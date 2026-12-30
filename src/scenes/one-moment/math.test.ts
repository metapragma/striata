import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { clockAt } from "../../math/parts";
import { between } from "../../test/arbitraries";
import { restsOf } from "../../test/film";
import { boxOf, doubleKeys, jumpsOf, labelsOf, outsideOf, textOf } from "../../test/picture";
import { type MomentParams, model, type Tone } from "./math";
import { MOMENTS, PRICES } from "./math/draw";
import { dayFrom, END, filmAfter, PRICE_ROWS, shotOf, VERSIONS } from "./math/film";
import { placeOf, TALL, WIDE } from "./math/form";
import {
  BEFORE,
  BETWEEN,
  type Change,
  DAY,
  FIRST,
  getsOf,
  READS,
  type Read,
  ROWS,
  type Row,
  readsFrom,
  STARTS,
  sharedMoment,
  versionsOf,
  WAITING,
} from "./math/store";
import { scene } from "./scene";

/** One place for each value. */
type Store = Readonly<Record<Row, number>>;

/** A second way to calculate: a store with one place for each value, at a time. A change comes into it as a whole, at its finish. */
function storeAt(changes: readonly Change[], time: number): Store {
  const store = { ...FIRST } as Record<Row, number>;
  for (const { finish, writes } of [...changes].sort((a, b) => a.finish - b.finish)) {
    if (finish <= time) {
      for (const { row, value } of writes) {
        store[row] = value;
      }
    }
  }
  return store;
}

const changes: fc.Arbitrary<readonly Change[]> = fc
  .array(
    fc.record({
      start: between(0, 10),
      long: between(0.01, 4),
      writes: fc.array(
        fc.record({ row: fc.constantFrom(...ROWS), part: between(0, 1), value: fc.nat(99) }),
        { minLength: 1, maxLength: 4 },
      ),
    }),
    { maxLength: 5 },
  )
  .map((all) =>
    all.map(({ start, long, writes }) => ({
      start,
      finish: start + long,
      writes: writes
        .map(({ row, part, value }) => ({ row, value, at: start + part * long }))
        .sort((a, b) => a.at - b.at),
    })),
  );
const reads: fc.Arbitrary<readonly Read[]> = fc.array(
  fc.record({ row: fc.constantFrom(...ROWS), at: between(0, 14) }),
  { minLength: 1, maxLength: 5 },
);
const valuesOf = (all: readonly { readonly value: number }[]) => all.map(({ value }) => value);

/** One time in each piece of the day in which nothing finishes. */
function piecesOf(all: readonly Change[]): readonly number[] {
  const ends = [...new Set(all.map(({ finish }) => finish))].sort((a, b) => a - b);
  return [-1, ...ends.map((end, i) => (end + (ends[i + 1] ?? end + 1)) / 2)];
}

describe("the store with old versions", () => {
  test.prop([changes, reads])(
    "gives the reader the values of a copy of the whole store, made at the start",
    (all, own) => {
      const copy = storeAt(all, Math.min(...own.map(({ at }) => at)));
      expect(valuesOf(getsOf(own, all, true))).toEqual(own.map(({ row }) => copy[row]));
    },
  );

  test.prop([changes, reads])(
    "gives, without old versions, the value that is there at each read",
    (all, own) => {
      expect(valuesOf(getsOf(own, all, false))).toEqual(
        own.map(({ row, at }) => storeAt(all, at)[row]),
      );
    },
  );

  test.prop([changes, fc.constantFrom(...ROWS), between(-2, 16)])(
    "has exactly one version of a value at each time",
    (all, row, time) => {
      const there = versionsOf(row, all).filter(({ from, to }) => from <= time && time < to);
      expect(valuesOf(there)).toEqual([storeAt(all, time)[row]]);
    },
  );

  test.prop([changes])("begins a version only at a finish, never at a write", (all) => {
    const ends = all.map(({ finish }) => finish);
    for (const row of ROWS) {
      for (const { from } of versionsOf(row, all).slice(1)) {
        expect(ends).toContain(from);
      }
    }
  });

  test.prop([changes, reads, fc.boolean()])(
    "finds the time in which all values were true together",
    (all, own, kept) => {
      const gets = getsOf(own, all, kept);
      const shared = sharedMoment(gets);
      const [from, to] = shared ?? [0, 0];
      // Versions, not values: two versions can have the same value.
      const together = piecesOf(all).filter((time) =>
        gets.every((got) => got.from <= time && time < got.to),
      );
      expect(shared !== null).toBe(together.length > 0);
      for (const time of together) {
        expect(from <= time && time < to).toBe(true);
        expect(valuesOf(gets)).toEqual(own.map(({ row }) => storeAt(all, time)[row]));
      }
      if (kept) {
        expect(shared).not.toBeNull();
      }
    },
  );
});

describe("the work in the scene", () => {
  it("has its writes between the start and the finish", () => {
    for (const { start, finish, writes } of [BETWEEN, BEFORE, WAITING, ...DAY]) {
      for (const { at } of writes) {
        expect(at).toBeGreaterThan(start);
        expect(at).toBeLessThan(finish);
      }
    }
  });

  it("gives Ben two prices that never were true together, and with old versions the two first ones", () => {
    for (const change of [BETWEEN, BEFORE]) {
      expect(valuesOf(getsOf(READS, [change], false))).toEqual([60, 80]);
      expect(sharedMoment(getsOf(READS, [change], false))).toBeNull();
      expect(valuesOf(getsOf(READS, [change], true))).toEqual([60, 60]);
    }
    const said = model(at("mix"));
    expect([said.mixed, said.snapshot]).toEqual([
      [60, 80],
      [60, 60],
    ]);
  });

  it("starts the second change before Ben, and ends it between the reads of Ben", () => {
    const [first, last] = READS.map(({ at: time }) => time);
    expect(BEFORE.start).toBeLessThan(first ?? 0);
    expect(BEFORE.finish).toBeGreaterThan(first ?? 0);
    expect(BEFORE.finish).toBeLessThan(last ?? 0);
    // The rule "the last price that somebody wrote" would give Ben the new price in the shop.
    expect(BEFORE.writes[0]?.at).toBeLessThan(first ?? 0);
  });

  it("lets Ada start only after the last read of Ben if there is one place for each price", () => {
    expect(WAITING.start).toBe(READS.at(-1)?.at);
    expect(valuesOf(getsOf(READS, [WAITING], false))).toEqual([60, 60]);
  });

  it("never has a change that is not finished at a read of the last step", () => {
    for (const start of STARTS) {
      for (const { at: time } of readsFrom(start)) {
        expect(DAY.filter((change) => change.start <= time && time < change.finish)).toEqual([]);
      }
    }
  });

  it("goes well without old versions for two of the four starts, and always with them", () => {
    const well = (kept: boolean) =>
      STARTS.filter((start) => sharedMoment(getsOf(readsFrom(start), DAY, kept)) !== null);
    expect(well(false)).toEqual([1, 3]);
    expect(well(true)).toEqual([...STARTS]);
  });
});

type Picture = Drawing<Tone>;
const NOTHING: MomentParams = { shot: 0, when: 0, which: 0, start: 0, store: 0 };
function at(shot: string, more: Partial<MomentParams> = {}): MomentParams {
  return { ...NOTHING, shot: shot === "mix" ? 0 : shotOf(shot), ...more };
}
const FORMS = [WIDE, TALL] as const;
const formsOf = (p: MomentParams) =>
  [model(p).drawing, model(p).tall].map((picture, i) => ({
    picture,
    form: FORMS[i] ?? WIDE,
    /** Half of the width of the form. */
    right: [800 / 9, 40][i] ?? 0,
  }));

const LAST = filmAfter(0).names.length - 1;
const params: fc.Arbitrary<MomentParams> = fc.oneof(
  fc.record({
    // Each shot, and moments between two shots.
    shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
    when: fc.nat(3),
    which: fc.nat(2),
    start: fc.constant(0),
    store: fc.constant(0),
  }),
  fc.record({
    shot: fc.constant(LAST),
    when: fc.constant(0),
    which: fc.constant(0),
    start: fc.constantFrom(0, ...STARTS),
    store: fc.nat(2),
  }),
);

const dotAt = (picture: Picture, row: Row) => picture.dots.find(({ key }) => key === `dot ${row}`);
const numberIn = (picture: Picture, key: string): number => Number(textOf(picture, key));
const has = (picture: Picture, key: string): boolean =>
  picture.surfaces.some((surface) => surface.key === key);

/** Each dot lies on a bar, and Ben gets the value of this bar. The other bars are quiet. */
function checkDots(picture: Picture, rows: readonly Row[]): void {
  for (const row of rows) {
    const [x = 0, y = 0] = dotAt(picture, row)?.at ?? [];
    const bars = VERSIONS.filter((version) => {
      if (version.row !== row || !has(picture, version.id)) {
        return false;
      }
      const { left, right, top, bottom } = boxOf(picture, version.id);
      return left <= x && x <= right && top <= y && y <= bottom;
    });
    expect(bars, row).toHaveLength(1);
    expect(numberIn(picture, `got ${row}`)).toBe(bars[0]?.value);
  }
}
/** The bars that the scene talks about. */
const brightOf = (picture: Picture): readonly string[] =>
  VERSIONS.map(({ id }) => id).filter(
    (id) => picture.surfaces.find(({ key }) => key === id)?.light === 1,
  );
const strengthOf = (picture: Picture, id: string): number =>
  picture.surfaces.find(({ key }) => key === id)?.strength ?? 0;
const lineOf = (picture: Picture, key: string) => picture.lines.find((line) => line.key === key);
const hasText = (picture: Picture, key: string): boolean => textOf(picture, key) !== undefined;
/** The dots stand on one upright line. */
const isUpright = (picture: Picture, rows: readonly Row[]): boolean =>
  new Set(rows.map((row) => dotAt(picture, row)?.at[0].toFixed(6))).size === 1;

/** A second way to find the moment: try each minute from the start of the day. */
const togetherAt = (gets: ReturnType<typeof getsOf>): number | null =>
  [1, 2, 3, 4, 5, 6].find((time) =>
    ROWS.every((row, i) => {
      const got = gets[i];
      return got !== undefined && got.from <= time && time < got.to && time >= STARTS[0] && row;
    }),
  ) ?? null;

describe("the picture", () => {
  it.each([
    ["web read", [BETWEEN], false],
    ["one moment", [BETWEEN], true],
    ["still one", [BEFORE], true],
    ["no wait", [BETWEEN], true],
  ] as const)("shows what Ben gets in the shot %s", (shot, all, kept) => {
    const gets = valuesOf(getsOf(READS, all, kept));
    for (const { picture, form } of formsOf(at(shot))) {
      checkDots(picture, PRICE_ROWS);
      expect(PRICE_ROWS.map((row) => numberIn(picture, `got ${row}`))).toEqual(gets);
      expect(isUpright(picture, PRICE_ROWS)).toBe(kept);
      // Each version goes from the finish of its change to the next one.
      for (const row of PRICE_ROWS) {
        const { left, right } = boxOf(picture, `${row} 0`);
        const next = boxOf(picture, `${row} 1`);
        const end = placeOf(form, all[0].finish);
        expect(left).toBeCloseTo(form.ends[0], 6);
        expect((right + next.left) / 2).toBeCloseTo(end, 6);
        expect(next.left - right).toBeLessThan(1);
      }
      // Both new prices begin at the end of the work of Ada.
      expect(boxOf(picture, "ada").right).toBeCloseTo(placeOf(form, all[0].finish), 6);
    }
  });

  it("lets the old price go when the new one comes, if there is one place for each price", () => {
    for (const row of PRICE_ROWS) {
      for (const { picture } of formsOf(at("Ada works"))) {
        expect(strengthOf(picture, `${row} 0`)).toBe(1);
      }
      for (const shot of ["replaced", "web read"]) {
        for (const { picture } of formsOf(at(shot))) {
          expect([0, 1].map((i) => strengthOf(picture, `${row} ${i}`) > 0.5)).toEqual([
            false,
            true,
          ]);
        }
      }
      for (const shot of ["beside", "web later", "one moment"]) {
        for (const { picture } of formsOf(at(shot))) {
          expect([0, 1].map((i) => strengthOf(picture, `${row} ${i}`))).toEqual([1, 1]);
        }
      }
    }
  });

  it("shows a price that is not finished beside its row, and not in the row", () => {
    for (const shot of ["which", "not yet"]) {
      for (const { picture, form } of formsOf(at(shot))) {
        expect(has(picture, "draft shop")).toBe(true);
        expect(textOf(picture, "draft shop")).toBe(`${BEFORE.writes[0]?.value}`);
        expect(has(picture, "shop 1")).toBe(false);
        // Ada has not written the web price yet.
        expect(has(picture, "draft web")).toBe(false);
        const { top, bottom, left } = boxOf(picture, "draft shop");
        expect(top).toBeGreaterThan(boxOf(picture, "row shop").bottom);
        expect(bottom).toBeLessThan(boxOf(picture, "row web").top);
        expect(left).toBeCloseTo(placeOf(form, BEFORE.writes[0]?.at ?? 0), 6);
      }
    }
    for (const { picture } of formsOf(at("not yet"))) {
      checkDots(picture, ["shop"]);
    }
  });

  it("does not give the answer to a question before the person has answered", () => {
    for (const { picture } of formsOf(at("which"))) {
      // Ben is at work, and nothing shows what he gets. No price is brighter than the other one.
      expect(has(picture, "ben")).toBe(true);
      expect(picture.dots).toEqual([]);
      expect(hasText(picture, "got shop")).toBe(false);
      expect(
        ["shop 0", "draft shop"].map((id) => picture.surfaces.find(({ key }) => key === id)?.light),
      ).toEqual([1, 1]);
    }
    for (const { picture } of formsOf(at("when"))) {
      expect(lineOf(picture, "look")).toBeUndefined();
      expect(brightOf(picture)).toEqual(["shop 0", "web 1"]);
      for (const { id, row } of VERSIONS) {
        expect(strengthOf(picture, id)).toBe(row === "shirts" || id.endsWith("2") ? 0 : 1);
      }
    }
  });

  it("puts the upright line at the moment that the person chose, and then at the edge", () => {
    const lineAt = (shot: string, when: number, time: number, bright: readonly string[]) => {
      for (const { picture, form } of formsOf(at(shot, { when }))) {
        const line = lineOf(picture, "look");
        const x = placeOf(form, time);
        expect(line?.points.map(([one]) => one)).toEqual([x, x]);
        // The line goes over both rows, and the bright prices are the ones under it.
        expect(line?.points[0]?.[1]).toBeLessThan(boxOf(picture, "row shop").top);
        expect(line?.points[1]?.[1]).toBeGreaterThan(boxOf(picture, "row web").bottom);
        expect(brightOf(picture)).toEqual(bright);
      }
    };
    READS.forEach(({ at: time }, i) => {
      const there = PRICE_ROWS.map((row) => {
        const number = versionsOf(row, [BETWEEN]).findIndex(
          ({ from, to }) => from <= time && time < to,
        );
        return `${row} ${number}`;
      });
      lineAt("chosen", i + 1, time, there);
    });
    lineAt("edge", 3, BETWEEN.finish, ["shop 0", "web 1"]);
    for (const when of [0, 3]) {
      for (const { picture } of formsOf(at("chosen", { when }))) {
        expect(lineOf(picture, "look")).toBeUndefined();
      }
    }
  });

  it.each(["web read", "edge", "one moment", "still one", "waits", "after Ben", "no wait"])(
    "marks the values of Ben as an answer in the shot %s only if they are from one moment",
    (shot) => {
      for (const { picture } of formsOf(at(shot))) {
        const [shop, web] = PRICE_ROWS.map((row) => numberIn(picture, `got ${row}`));
        // In these shots, the prices of one moment are always equal.
        expect(lineOf(picture, "equal") !== undefined).toBe(shop === web);
        const got = labelsOf(picture).find(({ key }) => key === "got web");
        expect(got?.parts[0]?.tone).toEqual({
          from: "text",
          to: "answer",
          k: shop === web ? 1 : 0,
        });
      }
    },
  );

  test.prop([params])("shows a value of Ben only after the read", (p) => {
    const own = p.start > 0 || p.store > 0;
    const shot = own ? dayFrom(p.start || 2, p.store !== 2) : filmAfter(p.when).at(p.shot);
    for (const { picture } of formsOf(p)) {
      for (const row of ROWS) {
        if (hasText(picture, `got ${row}`)) {
          expect(shot.now).toBeGreaterThan(shot.reads[row]);
          expect(dotAt(picture, row)).toBeDefined();
        }
      }
    }
  });

  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST)).toEqual([]);
    }
  });

  it("says in a small line what the rule is, and where it ends", () => {
    const notes: Readonly<Record<string, string>> = {
      "one moment": "snapshot",
      "not yet": "undo",
      "no wait": "writers",
      "all stay": "room",
      "new day": "stock",
    };
    for (const [shot, id] of Object.entries(notes)) {
      for (const { picture } of formsOf(at(shot))) {
        const shown = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
        expect(shown.map(({ key }) => key)).toEqual([`note ${id}`]);
      }
    }
  });

  it("lets Ada wait from the time at which she asks to the last read of Ben", () => {
    for (const { picture, form } of formsOf(at("after Ben"))) {
      const wait = boxOf(picture, "wait");
      expect(wait.left).toBeCloseTo(placeOf(form, BETWEEN.start), 6);
      expect(wait.right).toBeCloseTo(boxOf(picture, "ben").right, 6);
      expect(boxOf(picture, "ada").left).toBeCloseTo(wait.right, 6);
    }
    for (const { picture } of formsOf(at("no wait"))) {
      expect(has(picture, "wait")).toBe(false);
    }
  });

  it("keeps each old price while Ben is at work, and lets it go after that", () => {
    for (const row of PRICE_ROWS) {
      for (const { picture, form } of formsOf(at("all stay"))) {
        expect([0, 1, 2].map((i) => strengthOf(picture, `${row} ${i}`))).toEqual([1, 1, 1]);
        // The work of Ben goes on.
        expect(boxOf(picture, "ben").right).toBeGreaterThan(placeOf(form, 6.1));
      }
      for (const { picture } of formsOf(at("old ones go"))) {
        const [old = 1, next = 1, last] = [0, 1, 2].map((i) => strengthOf(picture, `${row} ${i}`));
        expect(last).toBe(1);
        expect(Math.max(old, next)).toBeLessThan(0.5);
      }
    }
    // Two different prices came after the first one.
    expect(versionsOf("shop", DAY).map(({ value }) => value)).toEqual([60, 80, 70]);
  });

  test.prop([fc.constantFrom(...STARTS), fc.constantFrom(1, 2)])(
    "shows the reads of the person in the last step",
    (start, store) => {
      const p = at("try", { start, store });
      const kept = store === 1;
      const gets = getsOf(readsFrom(start), DAY, kept);
      for (const { picture, form } of formsOf(p)) {
        checkDots(picture, ROWS);
        expect(ROWS.map((row) => numberIn(picture, `got ${row}`))).toEqual(valuesOf(gets));
        expect(isUpright(picture, ROWS)).toBe(kept);
        const bright = brightOf(picture);
        expect(bright).toHaveLength(ROWS.length);
        for (const { id, row } of VERSIONS) {
          // Without old versions, the store has only the last one of each row.
          const isThere =
            kept || bright.includes(id) || id === `${row} ${versionsOf(row, DAY).length - 1}`;
          expect(strengthOf(picture, id) === 1, id).toBe(isThere);
        }
        // If the values were true together by luck, a line shows when.
        const moment = piecesOf(DAY).length > 0 && !kept ? togetherAt(gets) : null;
        const line = lineOf(picture, "look");
        expect(line?.points[0]?.[0] ?? null).toEqual(moment && placeOf(form, moment));
        ROWS.forEach((row, i) => {
          const time = kept ? start : start + i;
          expect(dotAt(picture, row)?.at[0]).toBeCloseTo(placeOf(form, time), 6);
        });
        // The two choices of the person are pressed.
        expect(picture.areas.filter(({ pressed }) => pressed).map(({ set }) => set)).toEqual([
          { start },
          { store },
        ]);
        expect(picture.areas.map(({ set }) => set)).toEqual([
          ...STARTS.map((time) => ({ start: time })),
          { store: 1 },
          { store: 2 },
        ]);
      }
      expect(model(p).own.together).toBe(sharedMoment(gets) !== null);
      expect(dayFrom(start, kept).one).toBe(sharedMoment(gets) === null ? 0 : 1);
    },
  );

  it("has the same picture at the end as after a click on the time that is already chosen", () => {
    const [own, picked] = [model(at("try")).drawing, model(at("try", { start: 2 })).drawing];
    expect({ ...picked, areas: [] }).toEqual({ ...own, areas: [] });
    // Before the first click, no choice of the person is pressed.
    expect(own.areas.filter(({ pressed }) => pressed)).toEqual([]);
  });

  test.prop([params])("keeps everything in the picture, without a double key", (p) => {
    for (const { picture, right } of formsOf(p)) {
      expect(outsideOf(picture, right)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
    }
  });

  test.prop([params])("never shows something that is after the time now", (p) => {
    const own = p.start > 0 || p.store > 0;
    const now = own ? END : filmAfter(p.when).at(p.shot).now;
    for (const { picture, form } of formsOf(p)) {
      const end = placeOf(form, Math.min(now, END)) + 1e-6;
      for (const key of [...VERSIONS.map(({ id }) => id), "ada", "again", "ben", "wait"]) {
        if (has(picture, key)) {
          expect(boxOf(picture, key).right, key).toBeLessThanOrEqual(end);
        }
      }
      for (const row of ROWS) {
        expect(dotAt(picture, row)?.at[0] ?? form.ends[0]).toBeLessThanOrEqual(end);
      }
    }
  });

  it.each(["replaced", "web read", "edge", "one moment", "after Ben", "no wait", "all stay"])(
    "has the number of each price in the shot %s",
    (shot) => {
      for (const { picture } of formsOf(at(shot))) {
        for (const { id, value } of VERSIONS.filter((version) => has(picture, version.id))) {
          const text = labelsOf(picture).find(({ key }) => key === id);
          expect(Number(textOf(picture, id)), id).toBe(value);
          expect(text?.strength, id).toBeGreaterThan(0.8 * strengthOf(picture, id));
        }
      }
    },
  );

  test.prop([params])("never lets two values of Ben lie on each other", (p) => {
    for (const { picture } of formsOf(p)) {
      const got = labelsOf(picture).filter(({ key }) => key.startsWith("got "));
      const heights = got.map(({ at: [, y] }) => y).sort((a, b) => a - b);
      heights.slice(1).forEach((y, i) => {
        expect(y - (heights[i] ?? 0)).toBeGreaterThan(8);
      });
    }
  });
});

describe("the questions", () => {
  /** The caption after an answer to a question. */
  const replyTo = (key: "when" | "which", answer: number): string => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === key);
    return scene.frame(asked?.resumeAt ?? 0, answer === 0 ? {} : { [key]: answer }).caption;
  };

  it("say yes only to the moment at which both prices were true", () => {
    const got = valuesOf(getsOf(READS, [BETWEEN], false));
    const right = [...READS.map(({ at: time }) => time), null].map((time) => {
      const store = storeAt([BETWEEN], time ?? 0);
      return time === null
        ? piecesOf([BETWEEN]).every((one) => {
            const then = storeAt([BETWEEN], one);
            return then.shop !== got[0] || then.web !== got[1];
          })
        : store.shop === got[0] && store.web === got[1];
    });
    expect(right).toEqual([false, false, true]);
    right.forEach((yes, i) => {
      expect(replyTo("when", i + 1).startsWith("Right")).toBe(yes);
    });
    expect(MOMENTS).toEqual(["At 9:02", "At 9:05", "Never"]);
    // The reply to a wrong answer names a price that was true at this moment.
    expect(replyTo("when", 1)).toBe(`At 9:02, the web price was ${storeAt([BETWEEN], 2).web}.`);
    expect(replyTo("when", 2)).toBe(`At 9:05, the shop price was ${storeAt([BETWEEN], 5).shop}.`);
  });

  it("say yes only to the last finished price", () => {
    const got = storeAt([BEFORE], 2).shop;
    PRICES.forEach((price, i) => {
      expect(replyTo("which", i + 1).startsWith("Right"), price).toBe(Number(price) === got);
    });
  });

  it("can be answered with a click on a pill", () => {
    for (const { picture } of formsOf(at("when"))) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual(
        MOMENTS.map((label, i) => [label, { when: i + 1 }]),
      );
    }
    for (const { picture } of formsOf(at("which"))) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual(
        PRICES.map((label, i) => [label, { which: i + 1 }]),
      );
    }
  });
});

describe("the captions", () => {
  it("stand at the shot that shows what they say", () => {
    const said: Readonly<Record<string, string>> = {
      "Then Ada changes both prices.": "Ada works",
      "The 80 takes the place of the 60.": "replaced",
      "At 9:05, Ben reads the web price.": "web after",
      "When were the prices 60 and 80?": "when",
      "Never: 60 ended when 80 began.": "edge",
      "The 80 goes beside the old 60.": "beside",
      "Ben started at 9:02, so he gets 60.": "stands up",
      "60 and 60, both from 9:02.": "one moment",
      "Ada wrote 80, but is not done.": "at work",
      "60. Ada is not done yet.": "not yet",
      "Ada is done. Both new prices begin.": "finished",
      "Ben still gets 60 and 60.": "still one",
      "To prevent a mix, Ada must wait.": "after Ben",
      "Now keep the old prices again.": "stands up again",
      "If old prices stay, neither waits.": "no wait",
      "Ben is not done. All three stay.": "all stay",
      "Ben is done. The old ones can go.": "old ones go",
    };
    const seen = restsOf(scene);
    for (const [words, shot] of Object.entries(said)) {
      expect(seen.get(words), words).toBe(shotOf(shot));
    }
  });

  it("say the values of the last step as they are", () => {
    const end = scene.duration;
    for (const start of STARTS) {
      expect(scene.frame(end, { start }).caption).toBe(`All three are from ${clockAt(start)}.`);
      const together =
        sharedMoment(getsOf(readsFrom(start), DAY, false)) !== null
          ? `All three were true at ${clockAt(togetherAt(getsOf(readsFrom(start), DAY, false)) ?? 0)}, by luck.`
          : "These three were never together.";
      expect(scene.frame(end, { start, store: 2 }).caption).toBe(together);
    }
  });
});
