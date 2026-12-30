import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { doubleKeys, labelsOf, outsideOf, textOf } from "../../test/picture";
import { type LogFirstParams, model } from "./math";
import { SHOTS, shotOf } from "./math/film";
import {
  BAD_DISK,
  DISKS,
  diskOf,
  isRepaired,
  NEW,
  NOTE_FIRST,
  OLD,
  PAGE_FIRST,
  pastsOf,
  priceAfter,
  type Sent,
  sentAfter,
} from "./math/story";
import { scene } from "./scene";

const NOBODY: LogFirstParams = { shot: 0, first: 0, disk: 0, sendNote: 0, sendPage: 0, cut: 0 };
const at = (shot: string, person: Partial<LogFirstParams> = {}) =>
  model({ ...NOBODY, ...person, shot: shotOf(shot) });
const nameOf = ({ page, note }: Sent): string => `${page} ${note}`;

describe("the two orders", () => {
  it("leave one disk that is not repaired, and it is on the way of the page first", () => {
    const bad = (order: typeof PAGE_FIRST) =>
      [0, 1, 2].filter((crash) => !isRepaired(sentAfter(order, crash)));
    expect(bad(PAGE_FIRST)).toEqual([1]);
    expect(bad(NOTE_FIRST)).toEqual([]);
    expect(DISKS.map(isRepaired)).toEqual(DISKS.map((_, i) => i !== BAD_DISK));
  });

  it("start at the same disk, end at the same disk, and pass all four", () => {
    for (const crash of [0, 2]) {
      expect(sentAfter(PAGE_FIRST, crash)).toEqual(sentAfter(NOTE_FIRST, crash));
    }
    const passed = [PAGE_FIRST, NOTE_FIRST].flatMap((order) =>
      [0, 1, 2].map((crash) => nameOf(sentAfter(order, crash))),
    );
    expect(new Set(passed)).toEqual(new Set(DISKS.map(nameOf)));
  });
});

describe("the price before the crash", () => {
  it("is not clear for exactly one of the four disks", () => {
    expect(DISKS.map((sent) => pastsOf(sent).length)).toEqual(
      DISKS.map((_, i) => (i === BAD_DISK ? 2 : 1)),
    );
  });

  it("can be every price that leads to the same disk, and no other price", () => {
    // In the first story, Ada writes 80 over 60. A crash in it can leave each of the four disks.
    // In the second story, nobody writes, and the price is 60 or 80.
    for (const sent of DISKS) {
      const untouched = [OLD, NEW].filter(
        (price) =>
          JSON.stringify({ pages: { shirt: price }, log: [] }) === JSON.stringify(diskOf(sent)),
      );
      expect(new Set(pastsOf(sent)), nameOf(sent)).toEqual(new Set([OLD, ...untouched]));
    }
  });

  it("is the price after the repair, if it is clear", () => {
    for (const sent of DISKS.filter((_, i) => i !== BAD_DISK)) {
      expect(pastsOf(sent)).toEqual([priceAfter(sent)]);
    }
  });
});

const LAST = SHOTS.length - 1;
const params: fc.Arbitrary<LogFirstParams> = fc.record({
  // Each shot, and moments between two shots.
  shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
  first: fc.nat(3),
  disk: fc.nat(4),
  sendNote: fc.nat(1),
  sendPage: fc.nat(1),
  cut: fc.nat(1),
});
const both = ({ drawing, tall }: ReturnType<typeof model>) =>
  [
    [drawing, 800 / 9],
    [tall, 40],
  ] as const;

describe("the picture", () => {
  test.prop([params])("has all of its parts inside, and each part one time", (p) => {
    for (const [picture, right] of both(model(p))) {
      expect(outsideOf(picture, right), `${p.shot}`).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
    }
  });

  it("shows no part of the memory while the power is off", () => {
    const inFilm = SHOTS.flatMap(({ power }, shot) =>
      power === 0 ? [model({ ...NOBODY, shot })] : [],
    );
    const cutByPerson = DISKS.map(({ page, note }) =>
      at("try", { sendPage: Number(page), sendNote: Number(note), cut: 1 }),
    );
    expect(inFilm.length).toBeGreaterThan(3);
    for (const [picture] of [...inFilm, ...cutByPerson].flatMap(both)) {
      const lost = [...picture.surfaces, ...labelsOf(picture)].filter(({ key }) =>
        /^memory( page| note|$)/.test(key),
      );
      expect(lost).toEqual([]);
    }
  });

  it("makes the note before the change, also in the memory", () => {
    for (let shot = 0; shot <= shotOf("which first"); shot += 0.05) {
      const { drawing } = model({ ...NOBODY, shot });
      if (textOf(drawing, "memory page number") === `${NEW}`) {
        expect(textOf(drawing, "memory note words"), `${shot}`).toBe(`was ${OLD}, now ${NEW}`);
      }
    }
    const { drawing } = at("rule");
    expect(textOf(drawing, "memory page number")).toBe(`${OLD}`);
    expect(textOf(drawing, "memory note words")).toBe(`was ${OLD}, now ${NEW}`);
  });

  it("starts again without a part that flies back", () => {
    for (const [from, to] of [
      ["was new", "again"],
      ["note repair", "power again"],
      ["name", "try"],
    ] as const) {
      const [first, last] = [shotOf(from), shotOf(to)];
      expect(last).toBe(first + 1);
      for (const k of [0.1, 0.4, 0.6, 0.9]) {
        for (const [picture] of both(model({ ...NOBODY, shot: first + k }))) {
          expect(picture.moving?.surfaces, `${from} ${k}`).toEqual([]);
        }
      }
    }
  });

  it("shows after each crash what the repair makes of the disk", () => {
    const said = (picture: Drawing<string>) => ({
      disk: textOf(picture, "disk page number"),
      note: textOf(picture, "disk note words"),
      price: textOf(picture, "repaired price"),
      pasts: ["past old", "past new"].map((key) => textOf(picture, key)),
    });
    for (const sent of DISKS) {
      const person = { sendPage: Number(sent.page), sendNote: Number(sent.note), cut: 1 };
      const good = isRepaired(sent);
      for (const [picture] of both(at("try", person))) {
        expect(said(picture), nameOf(sent)).toEqual({
          disk: `${good ? priceAfter(sent) : NEW}`,
          note: sent.note ? `was ${OLD}, now ${NEW}` : undefined,
          price: good ? `${OLD}` : undefined,
          pasts: good ? [undefined, undefined] : [`${OLD}, then ${NEW}`, `always ${NEW}`],
        });
      }
    }
  });

  it("shows the film as the story says it", () => {
    const pageAt = (shot: string) => textOf(at(shot).drawing, "disk page number");
    expect(["price", "page down", "page crash", "was new"].map(pageAt)).toEqual(
      [OLD, NEW, NEW, NEW].map(String),
    );
    expect(["note crash", "note repair", "both crash", "both repair"].map(pageAt)).toEqual(
      [OLD, OLD, NEW, priceAfter({ page: true, note: true })].map(String),
    );
  });

  it("shows the four disks of the story in the square", () => {
    for (const [picture] of both(at("which disk"))) {
      DISKS.forEach((sent, i) => {
        const { pages, log } = diskOf(sent);
        expect(textOf(picture, `disk ${i} page number`)).toBe(`${pages.shirt}`);
        expect(textOf(picture, `disk ${i} note words`) !== undefined).toBe(log.length > 0);
      });
    }
  });
});

describe("the areas for a click", () => {
  it("set the answer that they stand for", () => {
    const setsAt = (shot: string) =>
      both(at(shot)).map(([picture]) =>
        Object.fromEntries(picture.areas.map(({ key, set }) => [key, set])),
      );
    for (const sets of setsAt("which first")) {
      expect(sets).toEqual({ "first note": { first: 2 }, "first page": { first: 1 } });
    }
    // After a cut, one press gives back all that the person did.
    const done = { cut: 1, sendNote: 0, sendPage: 1 };
    expect(at("try", done).drawing.areas).toMatchObject([
      { key: "cut", label: "Start again", startsAgain: true, set: done },
    ]);
    for (const sets of setsAt("which disk")) {
      expect(sets[`pick ${BAD_DISK}`]).toEqual({ disk: BAD_DISK + 1 });
      expect(Object.keys(sets)).toHaveLength(DISKS.length);
    }
    expect(at("which disk", { disk: BAD_DISK + 1 }).found).toBe(true);
    expect(at("which disk", { disk: BAD_DISK }).found).toBe(false);
  });

  it("offer no way down while the power is off", () => {
    const keys = (cut: number) => at("try", { cut }).drawing.areas.map(({ key }) => key);
    expect(keys(0)).toEqual(["cut", "send note", "send page"]);
    expect(keys(1)).toEqual(["cut"]);
  });
});

describe("the captions", () => {
  const replyTo = (key: string, overrides: Record<string, number>): string => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === key);
    return scene.frame(asked?.resumeAt ?? 0, overrides).caption;
  };

  it("answer what the person chose", () => {
    expect(replyTo("first", { first: 1 })).toMatch(/^The page/);
    expect(replyTo("first", { first: 2 })).toMatch(/^Right, the note/);
    expect(replyTo("first", { first: 3 })).toMatch(/^No difference/);
    expect(replyTo("disk", { disk: BAD_DISK + 1 })).toMatch(/^Right/);
    expect(replyTo("disk", {})).toMatch(/^This one/);
    // A wrong disk gets the reason why it is not a problem: its page, or its note.
    DISKS.forEach((sent, i) => {
      if (i !== BAD_DISK) {
        const reason = sent.note ? `the note says ${OLD}` : `the page still says ${OLD}`;
        expect(replyTo("disk", { disk: i + 1 })).toBe(`There, ${reason}.`);
      }
    });
  });

  it("say in the last step which crash nobody can repair", () => {
    for (const { page, note } of DISKS) {
      const { caption } = scene.frame(scene.duration, {
        sendPage: Number(page),
        sendNote: Number(note),
        cut: 1,
      });
      expect(/Nobody/.test(caption), caption).toBe(!isRepaired({ page, note }));
    }
  });
});
