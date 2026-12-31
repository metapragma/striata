import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Change, changesIn, counts, type Disk, DONE, type Line, repaired } from "./disk";

const PAGES = ["shop", "web", "app"] as const;
type Page = (typeof PAGES)[number];

/** A write that goes to the disk: a line of the log, or a page with the value of a change. */
type Write = { readonly line: Line<Page> } | { readonly change: Change<Page> };

const START = { shop: 60, web: 40, app: 20 } as const;

/** One transaction. A page can change more than one time, and each note has the value from before. */
const transaction = fc
  .array(fc.tuple(fc.constantFrom(...PAGES), fc.integer({ min: 1, max: 99 })), {
    minLength: 1,
    maxLength: 5,
  })
  .map((wanted) => {
    const pages: Record<Page, number> = { ...START };
    return wanted.map(([page, now]): Change<Page> => {
      const was = pages[page];
      pages[page] = now;
      return { page, was, now };
    });
  });

/** The pages after some changes. */
function after(changes: readonly Change<Page>[]): Record<Page, number> {
  const pages: Record<Page, number> = { ...START };
  for (const { page, now } of changes) {
    pages[page] = now;
  }
  return pages;
}

/** What is on the disk after some of the writes. */
function diskAfter(writes: readonly Write[]): Disk<Page> {
  return {
    log: writes.flatMap((write) => ("line" in write ? [write.line] : [])),
    pages: after(writes.flatMap((write) => ("change" in write ? [write.change] : []))),
  };
}

/**
 * An order of all writes: the log in its order, and each page change at a place that
 * the numbers choose. With the rule, the place is after the note about the change.
 * The changes of one page stay in their order.
 */
function orderOf(changes: readonly Change<Page>[], places: readonly number[], keepsRule: boolean) {
  const log: Line<Page>[] = [...changes, DONE];
  const slots = changes.map((change, i) => {
    const first = keepsRule ? i + 1 : 0;
    const place = first + ((places[i] ?? 0) % (log.length + 1 - first));
    return { change, place };
  });
  // A later change of the same page does not go down before an earlier one.
  slots.forEach((slot, i) => {
    const earlier = slots.slice(0, i).filter(({ change }) => change.page === slot.change.page);
    slot.place = Math.max(slot.place, ...earlier.map(({ place }) => place));
  });
  return Array.from({ length: log.length + 1 }, (_, place): Write[] => {
    const line = log[place - 1];
    const pages = slots.filter((slot) => slot.place === place);
    return [...(line === undefined ? [] : [{ line }]), ...pages.map(({ change }) => ({ change }))];
  }).flat();
}

const places = fc.array(fc.nat(99), { minLength: 5, maxLength: 5 });

describe("the repair", () => {
  test.prop([transaction, places, fc.nat(99)])(
    "gives all changes or none after a crash at any place, if each note goes before its page",
    (changes, chosen, cut) => {
      const writes = orderOf(changes, chosen, true);
      const disk = diskAfter(writes.slice(0, cut % (writes.length + 1)));
      expect(repaired(disk)).toEqual(disk.log.includes(DONE) ? after(changes) : START);
    },
  );

  test.prop([transaction, places, fc.nat(99)])(
    "changes nothing if it runs a second time",
    (changes, chosen, cut) => {
      const writes = orderOf(changes, chosen, false);
      const { pages, log } = diskAfter(writes.slice(0, cut % (writes.length + 1)));
      const once = repaired({ pages, log });
      expect(repaired({ pages: once, log })).toEqual(once);
    },
  );

  test.prop([transaction, fc.record({ shop: fc.nat(99), web: fc.nat(99), app: fc.nat(99) })])(
    "does not touch a page without a note",
    (changes, pages) => {
      for (const log of [changes, [...changes, DONE] as const]) {
        const result = repaired({ pages, log });
        const without = PAGES.filter((page) => !changes.some((change) => change.page === page));
        expect(without.map((page) => result[page])).toEqual(without.map((page) => pages[page]));
      }
    },
  );

  it("cannot take back a page that went down before its note", () => {
    const change = { page: "shop", was: 60, now: 80 } as const;
    expect(repaired(diskAfter([{ change }])).shop).toBe(80);
    expect(repaired(diskAfter([{ change }, { line: change }])).shop).toBe(60);
  });
});

describe("a log", () => {
  test.prop([transaction])("counts only with its last line", (changes) => {
    expect(counts(changes)).toBe(false);
    expect(counts([...changes, DONE])).toBe(true);
    expect(changesIn([...changes, DONE])).toEqual(changes);
  });
});
