import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { startOfWay } from "../../math/outline";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type NameParams } from "./math";
import { CUT_BY, roundWay } from "./math/draw";
import { SHOTS, shotOf } from "./math/film";
import { CHANGED, FILES, HOLDERS, type Holder, TEXTS } from "./math/story";
import { scene } from "./scene";

const NOBODY: NameParams = {
  shot: 0,
  goes: 0,
  holds: 0,
  noQuick: 0,
  noPlan: 0,
  noTrip: 0,
  ended: 0,
};
const LAST = SHOTS.length - 1;
const at = (shot: string, person: Partial<NameParams> = {}) =>
  model({ ...NOBODY, ...person, shot: shotOf(shot) });
const both = ({ drawing, tall }: ReturnType<typeof model>) =>
  [
    [drawing, 800 / 9],
    [tall, 40],
  ] as const;

/** All ways to cut some of the four lines at the end. */
const CUTS = Array.from({ length: 16 }, (_, n) => ({
  noQuick: n & 1,
  noPlan: (n >> 1) & 1,
  noTrip: (n >> 2) & 1,
  ended: (n >> 3) & 1,
}));

/** What the picture itself says: the rows that are there with their numbers, and the files that are there. */
function read(picture: Drawing<string>) {
  const isFull = (key: string) => strengthOf(picture, key) > 0.99;
  const rows = HOLDERS.filter((holder) => isFull(`row ${holder}`));
  return {
    rows,
    numbers: rows.map((holder) => Number(textOf(picture, `row ${holder}-number`))),
    files: FILES.filter((file) => isFull(`file ${file}`)),
    texts: Object.fromEntries(FILES.map((file) => [file, textOf(picture, `file ${file}-text`)])),
    count: [0, 1, 2, 3].filter((n) => textOf(picture, `count ${n}`) !== undefined),
  };
}

/** The ends of the lines that are there: the row where it starts, and the file where it ends. */
function linesIn(picture: Drawing<string>) {
  return HOLDERS.flatMap((holder) => {
    const line = picture.lines.find(({ key }) => key === `line ${holder}`);
    const [start, end] = [line?.points.at(0), line?.points.at(-1)];
    if (start === undefined || end === undefined) {
      return [];
    }
    const file = FILES.find((id) => {
      const key = [`file ${id}`, `file ${id}-empty`].find((name) => strengthOf(picture, name) > 0);
      if (key === undefined) {
        return false;
      }
      const { left, top, bottom } = boxOf(picture, key);
      return Math.abs(end[0] - left) < 0.01 && top < end[1] && end[1] < bottom;
    });
    const row = boxOf(picture, `row ${holder}`);
    expect(start[0]).toBeCloseTo(row.right);
    expect(start[1]).toBeCloseTo((row.top + row.bottom) / 2);
    return [{ holder, file }];
  });
}

/** These shots show the moment between the cut of the last line and the end of the file. */
const LAST_LINE_CUT = ["cut list", "cut program"];
/** Here, a name is there, and its line is on its way. */
const NO_LINE_YET = ["folder", "ben", "quick"];

/** After the first question, the lines are counted. During the second question, they are not. */
const COUNTED = SHOTS.slice(shotOf("one line")).filter((name) => name !== "cut trip");

describe("the picture at rest", () => {
  const rests = [
    ...SHOTS.slice(0, -1).map((name) => [name, at(name)] as const),
    ...CUTS.map((cut) => [JSON.stringify(cut), at("try", cut)] as const),
  ];

  // In the first shot, no number is there. Its own test is below.
  it.each(rests.slice(1))(
    "shows a file if and only if a row with its number is there: %s",
    (name, seen) => {
      for (const [picture] of both(seen)) {
        const { numbers, files } = read(picture);
        const extra = LAST_LINE_CUT.includes(name) ? 1 : 0;
        const held = FILES.filter((file) => numbers.includes(file));
        expect(files.filter((file) => !held.includes(file))).toHaveLength(extra);
        expect(held.filter((file) => !files.includes(file))).toEqual([]);
      }
    },
  );

  it.each(rests)("has a line between two equal numbers, and no other line: %s", (name, seen) => {
    for (const [picture] of both(seen)) {
      const { rows, numbers } = read(picture);
      const expected = rows.map((holder, i) => ({ holder, file: numbers[i] }));
      const lines = linesIn(picture);
      if (NO_LINE_YET.includes(name)) {
        expect(expected).toEqual(expect.arrayContaining(lines));
        expect(lines.length).toBeLessThan(expected.length);
      } else {
        expect(lines).toEqual(expected);
      }
    }
  });

  it.each(rests)("counts the rows with a 7 in cream: %s", (name, seen) => {
    for (const [picture] of both(seen)) {
      const { numbers, count } = read(picture);
      const isCounted = name.startsWith("{") || COUNTED.includes(name);
      expect(count).toEqual(isCounted ? [numbers.filter((number) => number === 7).length] : []);
      const cream = labelsOf(picture).filter(({ parts }) =>
        parts.some(({ tone }) => tone === "answer"),
      );
      expect(cream.map(({ key }) => key)).toEqual(
        count.flatMap((n) => [`count ${n}`, `count word ${n}`]),
      );
    }
  });

  it("never changes the text of a file when a line comes or goes", () => {
    for (const name of SHOTS.slice(shotOf("change"))) {
      const { texts } = read(at(name).drawing);
      expect(texts[7]).toBe(CHANGED);
      expect([TEXTS[4], undefined]).toContain(texts[4]);
      expect([TEXTS[9], undefined]).toContain(texts[9]);
    }
  });

  it("leads from the shortcut to the name, and to no file", () => {
    for (const cut of CUTS) {
      for (const [picture] of both(at("try", cut))) {
        const path = picture.lines.find(({ key }) => key === "path");
        expect(path !== undefined).toBe(cut.noQuick === 0);
        if (path === undefined) {
          continue;
        }
        const key = cut.noTrip === 1 ? "row trip-empty" : "row trip";
        const { left, right, top } = boxOf(picture, key);
        const end = path.points.at(-1) ?? [Number.NaN, Number.NaN];
        expect(end[1]).toBeCloseTo(top);
        expect(left < end[0] && end[0] < (left + right) / 2).toBe(true);
        // On its way, it goes over no row, no file and no text.
        const steps = Array.from({ length: 99 }, (_, i) => (i + 1) / 100);
        const inner = steps.map((part) => startOfWay(path.points, part).at(-1) ?? end);
        const boxes = [
          ...picture.surfaces.map((card) => boxOf(picture, card.key)),
          ...picture.labels.map(lettersOf).map(([[left, top], [right, bottom]]) => {
            return { left, top, right, bottom };
          }),
        ];
        expect(inner.filter((place) => boxes.some((box) => isIn(place, box)))).toEqual([]);
        // Only a name that is there has the dot of a line at its end.
        expect(picture.dots.some((dot) => dot.key === "path end")).toBe(cut.noTrip === 0);
      }
    }
  });
});

const params: fc.Arbitrary<NameParams> = fc.record({
  // Each shot, and moments between two shots.
  shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
  goes: fc.nat(2),
  holds: fc.nat(3),
  noQuick: fc.nat(1),
  noPlan: fc.nat(1),
  noTrip: fc.nat(1),
  ended: fc.nat(1),
});

describe("the picture in motion", () => {
  test.prop([params])("has all of its parts inside, and each part one time", (p) => {
    for (const [picture, right] of both(model(p))) {
      expect(outsideOf(picture, right), `${p.shot}`).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(textsOnTexts(picture), `${p.shot}`).toEqual([]);
    }
  });

  it("has no part that comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const jumps = jumpsOf((shot) => model({ ...NOBODY, shot })[form], LAST);
      // An empty place comes under its row or its file, and a line gets its last dot when it
      // arrives. Nobody sees a jump there.
      expect(jumps.filter((jump) => !/-empty |^dot .* end /.test(jump))).toEqual([]);
    }
  });

  it("starts with each file as a part of its row", () => {
    for (const [picture] of both(at("folder"))) {
      for (const [row, file] of [
        ["list", 4],
        ["plan", 7],
      ] as const) {
        const [left, right] = [boxOf(picture, `row ${row}`), boxOf(picture, `file ${file}`)];
        expect(right.left).toBeCloseTo(left.right);
        expect([right.top, right.bottom]).toEqual([left.top, left.bottom]);
        expect(textOf(picture, `row ${row}-number`)).toBeUndefined();
      }
    }
  });
});

describe("the way of the shortcut", () => {
  const corner = fc.integer({ min: 5, max: 30 });
  test.prop([corner, corner, corner, fc.double({ min: 0, max: 1, noNaN: true })])(
    "starts and ends at its places, and a part of it is a part of its length",
    (down, across, further, part) => {
      const way = roundWay([
        [0, 0],
        [0, down],
        [-across, down],
        [-across, down + further],
      ]);
      const long = (places: typeof way) =>
        places
          .slice(1)
          .reduce(
            (sum, [x, y], i) =>
              sum + Math.hypot(x - (places[i]?.[0] ?? x), y - (places[i]?.[1] ?? y)),
            0,
          );
      expect(way[0]).toEqual([0, 0]);
      expect(way.at(-1)).toEqual([-across, down + further]);
      expect(long(startOfWay(way, part))).toBeCloseTo(part * long(way), 6);
      // Two round corners of the radius 3 at most: a little shorter than the way with sharp ones.
      expect(long(way)).toBeLessThan(down + across + further);
      expect(long(way)).toBeGreaterThan(down + across + further - 4);
    },
  );
});

describe("the areas for a click", () => {
  const PARAMS = ["noQuick", "noPlan", "noTrip", "ended"] as const;

  it("lie on the rows, and each one cuts the line of its row", () => {
    const cuttable = Object.keys(CUT_BY) as readonly (keyof typeof CUT_BY)[];
    for (const [picture] of both(at("try"))) {
      expect(picture.areas.map(({ key }) => key)).toEqual(cuttable.map((key) => `cut ${key}`));
      for (const area of picture.areas) {
        const holder = area.key.slice("cut ".length) as Holder;
        const { left, right, top, bottom } = boxOf(picture, `row ${holder}`);
        expect(area.corners[0]).toEqual([left, top]);
        expect(area.corners[2]).toEqual([right, bottom]);
        const after = read(model({ ...NOBODY, ...area.set, shot: LAST }).drawing);
        const before = read(picture).rows;
        expect(before).toContain(holder);
        expect(after.rows).toEqual(before.filter((row) => row !== holder));
      }
    }
  });

  it("are marked as pressed for each row that is away", () => {
    for (const cut of CUTS) {
      const { areas } = at("try", cut).drawing;
      expect(areas.map(({ pressed }) => pressed)).toEqual(PARAMS.map((key) => cut[key] === 1));
    }
  });

  it("are there only at the end", () => {
    const withAreas = SHOTS.filter((name) => at(name).drawing.areas.length > 0);
    expect(withAreas).toEqual(["try"]);
  });
});

describe("the captions", () => {
  const captionOf = (cut: (typeof CUTS)[number]) => scene.frame(scene.duration, cut).caption;

  it("say at the end what still holds file 7", () => {
    const WORDS = [/^The last line is cut\. File 7 goes\.$/, null, /^Two lines/] as const;
    for (const cut of CUTS) {
      const { rows, numbers } = read(at("try", cut).drawing);
      const holders = rows.filter((_, i) => numbers[i] === 7);
      const caption = captionOf(cut);
      if (holders.length === 1) {
        const who = { plan: "Ada's name", trip: "Ben's name", program: "The program holds" };
        const [only] = holders;
        expect(caption).toContain(who[only as keyof typeof who]);
        const others = Object.entries(who).filter(([key]) => key !== only);
        expect(others.filter(([, words]) => caption.includes(words))).toEqual([]);
      } else if (holders.length === 3) {
        expect(caption).toMatch(cut.noQuick === 1 ? /^Three lines/ : /^Click/);
      } else {
        expect(caption).toMatch(WORDS[holders.length] ?? /never/);
      }
    }
  });

  it("answer what the person chose", () => {
    const replyTo = (key: string, overrides: Record<string, number>): string => {
      const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
        .map((t) => scene.frame(t, {}).question)
        .find((question) => question?.key === key);
      return scene.frame(asked?.resumeAt ?? 0, overrides).caption;
    };
    expect(replyTo("goes", { goes: 1 })).toMatch(/^No, it stays/);
    expect(replyTo("goes", { goes: 2 })).toMatch(/^Right/);
    expect(replyTo("goes", {})).toMatch(/^It stays/);
    expect(replyTo("holds", { holds: 1 })).toMatch(/^One line is left: the program/);
    expect(replyTo("holds", { holds: 2 })).toMatch(/^Not the shortcut/);
    expect(replyTo("holds", { holds: 3 })).toMatch(/^Right/);
    expect(replyTo("holds", {})).toMatch(/^The program/);
  });

  it("tell only what the picture shows at that moment", () => {
    const seenAt = (caption: string) => {
      const times = Array.from({ length: Math.ceil(scene.duration * 10) }, (_, i) => i / 10);
      const last = times.findLast((t) => scene.frame(t, {}).caption === caption);
      const shot = scene.frame(last ?? 0, {}).params.shot ?? 0;
      return read(model({ ...NOBODY, shot }).drawing);
    };
    expect(seenAt("Two names, and still one file.")).toMatchObject({
      rows: ["list", "plan", "trip"],
      numbers: [4, 7, 7],
      files: [4, 7],
    });
    expect(seenAt("File 4 goes with it.")).toMatchObject({ rows: ["plan", "trip"], files: [7] });
    expect(seenAt("Is file 7 gone then, too?").count).toEqual([]);
    expect(seenAt("What still holds file 7?")).toMatchObject({
      rows: ["quick", "program"],
      count: [],
    });
    expect(seenAt("No name, but the file is there.")).toMatchObject({
      rows: ["quick", "program"],
      files: [7, 9],
    });
    expect(seenAt("No line is left. Now file 7 goes.")).toMatchObject({
      rows: ["quick"],
      files: [9],
      count: [0],
    });
  });
});
