import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, inkOn, type Place, wordsOf } from "../../math/drawing";
import { expectClose, expectCloseVector } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { boxOf, doubleKeys, labelsOf, outsideOf, textOf } from "../../test/picture";
import { model, type OnceParams, type Tone } from "./math";
import { ALL_PILOTS, LIGHTS, lightOf } from "./math/story";
import { scene } from "./scene";

/** The data of the scene, written one more time: name, base, id, code, day. */
const ROWS = [
  "Ada Oslo 10 OS1 Mon",
  "Ada Oslo 10 OS2 Fri",
  "Bo Lima 20 LM7 Mon",
  "Bo Lima 20 OS1 Tue",
  "Dara Oslo 40 OS1 Fri",
  "Eli Kyiv 50 KV3 Tue",
  "Eli Kyiv 50 KV4 Fri",
];
const cellsOf = (row: string | undefined): readonly string[] => (row ?? "").split(" ");
const idOf = (row: string | undefined): string => cellsOf(row)[2] ?? "";
/** The rows of each pilot, and the place of a row in its block. */
const BLOCKS = [[0, 1], [2, 3], [4], [5, 6]];
const keyOf = (j: number): string => {
  const block = BLOCKS.findIndex((rows) => rows.includes(j));
  return `pilot-${block}-${BLOCKS[block]?.indexOf(j)}`;
};

const share = fc.oneof(fc.constantFrom(0, 1), between(0, 1));
const upTo = (most: number) => fc.oneof(fc.nat(most), between(0, most));
const params: fc.Arbitrary<OnceParams> = fc.record({
  light: upTo(Object.keys(LIGHTS).length - 1),
  cover: upTo(2),
  link: share,
  told: share,
  change: upTo(2),
  chen: upTo(2),
  split: upTo(3),
  lines: share,
  seat: share,
  back: share,
  pick: fc.constant(0),
});

/** Nothing has happened yet. */
const START: OnceParams = {
  light: 0,
  cover: 0,
  link: 0,
  told: 0,
  change: 0,
  chen: 0,
  split: 0,
  lines: 0,
  seat: 0,
  back: 0,
  pick: 0,
};
/** The two tables at the end. */
const END: OnceParams = {
  ...START,
  light: lightOf("end"),
  change: 2,
  chen: 2,
  split: 3,
  lines: 1,
  seat: 1,
  back: 1,
};

type Picture = Drawing<Tone>;
const formsOf = (p: OnceParams): readonly Picture[] => [model(p).drawing, model(p).tall];

/** The words of row `j` of the one table. */
const tableRow = (picture: Picture, j: number): string =>
  [
    ...["name", "base", "id"].map((column) => textOf(picture, `${keyOf(j)}-${column}`)),
    ...["code", "day"].map((column) => textOf(picture, `flight-${j}-0-${column}`)),
  ].join(" ");

const pilotIn = (picture: Picture, key: string): string =>
  ["name", "base", "id"].map((column) => textOf(picture, `${key}-${column}`)).join(" ");

/** The surface of a pilot or of a flight whose side is at a place, in the middle of its height. */
function rowAt(picture: Picture, side: "left" | "right", [x, y]: Place): string | undefined {
  return picture.surfaces
    .map(({ key }) => ({ key, box: boxOf(picture, key) }))
    .find(
      ({ box }) =>
        Math.abs(box[side] - x) < 1e-6 && Math.abs((box.top + box.bottom) / 2 - y) < 1e-6,
    )?.key;
}

const has = (picture: Picture, key: string): boolean =>
  picture.surfaces.some((surface) => surface.key === key);

describe("the one table", () => {
  test.prop([params])("has the rows of the data at the start", ({ light }) => {
    for (const picture of formsOf({ ...START, light })) {
      expect(ROWS.map((_, j) => tableRow(picture, j))).toEqual(ROWS);
    }
  });

  it("covers a base, and no other cell of this row", () => {
    for (const [cover, j] of [
      [1, 0],
      [2, 4],
    ] as const) {
      for (const picture of formsOf({ ...START, cover })) {
        const [name, , id, code, day] = cellsOf(ROWS[j]);
        expect(tableRow(picture, j)).toBe([name, undefined, id, code, day].join(" "));
        expect(textOf(picture, `cover-${j}`)).toBe("?");
        // The cover lies on the place of the base: after the name and before the id.
        const [box, row] = [boxOf(picture, `cover-${j}`), boxOf(picture, keyOf(j))];
        expect(box.left > row.left && box.right < row.right).toBe(true);
        expectClose(box.top + 100, row.top + 100);
        expectClose(box.bottom + 100, row.bottom + 100);
        for (const other of ROWS.keys()) {
          expect(other === j || tableRow(picture, other) === ROWS[other]).toBe(true);
        }
      }
    }
  });

  it("gives the covered base back from a row with the same id", () => {
    for (const [i, picture] of formsOf({ ...START, cover: 1, link: 1, told: 0.5 }).entries()) {
      const from = boxOf(picture, keyOf(1));
      const copy = boxOf(picture, "copy");
      expect(copy.top).toBeLessThan(from.top);
      expect(textOf(picture, "copy")).toBe(cellsOf(ROWS[1])[1]);
      const [after] = [formsOf({ ...START, cover: 1, link: 1, told: 1 })[i] ?? picture];
      expect(tableRow(after, 0)).toBe(ROWS[0]);
      expect(has(after, "cover-0") || (after.moving?.surfaces.length ?? 0) > 0).toBe(false);
    }
  });

  it("has a line between the two rows of the first pilot, at their ids", () => {
    for (const picture of formsOf({ ...START, link: 1 })) {
      const points = picture.lines.find(({ key }) => key === "link")?.points ?? [];
      const ends = [points[0], points.at(-1)].map((at) => rowAt(picture, "right", at ?? [0, 0]));
      expect(ends).toEqual([keyOf(0), keyOf(1)]);
      expect(idOf(ROWS[0])).toBe(idOf(ROWS[1]));
    }
  });

  it("says two things about one pilot after one change, and one thing after two changes", () => {
    const basesOf = (change: number) =>
      formsOf({ ...START, change }).map((picture) =>
        [0, 1].map((j) => textOf(picture, `${keyOf(j)}-base`)),
      );
    expect(basesOf(0)).toEqual(Array(2).fill(["Oslo", "Oslo"]));
    expect(basesOf(1)).toEqual(Array(2).fill(["Kyiv", "Oslo"]));
    expect(basesOf(2)).toEqual(Array(2).fill(["Kyiv", "Kyiv"]));
  });
});

describe("the pilot without a flight", () => {
  test.prop([params])("never has a flight, and never a line", (p) => {
    for (const picture of formsOf(p)) {
      const names = labelsOf(picture).filter((text) => wordsOf(text) === "Chen");
      expect(names.every(({ key }) => /^chen(-below)?-name$/.test(key))).toBe(true);
      const rows = [has(picture, "chen"), has(picture, "chen-below")];
      expect(p.seat === 0 || p.seat === 1 ? rows[0] : p.seat === 1).toBe(p.seat === 1);
      if (rows[1]) {
        // The row below the table touches an empty place, and not the rows of the table.
        const [box, empty] = [boxOf(picture, "chen-below"), boxOf(picture, "chen-empty")];
        expectClose(box.right + 100, empty.left + 100);
        expect(box.top).toBeGreaterThan(boxOf(picture, "flight-6-0").bottom + 0.5);
      }
      for (const { key, points } of picture.lines.filter(({ key }) => key.startsWith("line-"))) {
        const at =
          p.split === 3 && p.lines === 1 ? rowAt(picture, "right", points[0] ?? [0, 0]) : "";
        expect(at, key).not.toMatch(/^chen/);
      }
    }
  });
});

describe("the two tables", () => {
  test.prop([params])("have each pilot one time, in the order of the ids", (p) => {
    for (const picture of formsOf({ ...p, ...END, light: p.light })) {
      const pilots = ["pilot-0-0", "pilot-1-0", "chen", "pilot-2-0", "pilot-3-0"];
      const right = [...new Set(ROWS.map((row) => cellsOf(row).slice(0, 3).join(" ")))];
      right.splice(2, 0, "Chen Lima 30");
      expect(pilots.map((key) => pilotIn(picture, key))).toEqual(right);
      const tops = pilots.map((key) => boxOf(picture, key).top);
      expect(tops).toEqual([...tops].sort((a, b) => a - b));
      for (const word of right.map((row) => cellsOf(row)[0])) {
        expect(labelsOf(picture).filter((text) => wordsOf(text) === word)).toHaveLength(1);
      }
    }
  });

  test.prop([params])("have a line from each flight to the pilot with the same id", (p) => {
    for (const picture of formsOf({ ...p, ...END, light: p.light })) {
      const lines = picture.lines.filter(({ key }) => key.startsWith("line-"));
      const ends = lines.map(({ points }) => {
        const pilot = rowAt(picture, "right", points[0] ?? [0, 0]);
        const flight = rowAt(picture, "left", points.at(-1) ?? [0, 0]);
        expect(textOf(picture, `${pilot}-id`)).toBe(textOf(picture, `${flight}-id`));
        const [code, day] = ["code", "day"].map((column) => textOf(picture, `${flight}-${column}`));
        return `${textOf(picture, `${pilot}-name`)} ${textOf(picture, `${pilot}-id`)} ${code} ${day}`;
      });
      const right = ROWS.map(cellsOf).map(([name, , id, code, day]) => [name, id, code, day]);
      expect(ends.sort()).toEqual(right.map((row) => row.join(" ")).sort());
    }
  });

  test.prop([params, upTo(3)])(
    "come from the rows, and both of them keep the id on the way",
    (p, split) => {
      for (const picture of formsOf({ ...START, light: p.light, split })) {
        for (const [i, rows] of BLOCKS.entries()) {
          const words = cellsOf(ROWS[rows[0] ?? 0]);
          expect(textOf(picture, `pilot-${i}-0-name`)).toBe(words[0]);
          expect(textOf(picture, `pilot-${i}-0-base`)).toBe(words[1]);
          expect(textOf(picture, `pilot-${i}-0-id`)).toBe(words[2]);
          for (const j of split > 1.3 ? rows : []) {
            const id = textOf(picture, `key-${j}-id`) ?? textOf(picture, `flight-${j}-0-id`);
            expect(id).toBe(words[2]);
          }
        }
      }
    },
  );
});

describe("a pilot that the person moves", () => {
  const index = fc.integer({ min: 1, max: ALL_PILOTS.length });

  test.prop([index])("has one change, and only the flights of this pilot are bright", (pick) => {
    const pilot = ALL_PILOTS[pick - 1];
    const own = ROWS.filter((row) => cellsOf(row)[0] === pilot?.name);
    const words = ["no", "one", "two"];
    const { moved } = model({ ...END, pick });
    expect(moved?.name).toBe(pilot?.name);
    expect(moved?.before).toBe(words[own.length]);
    formsOf({ ...END, pick }).forEach((picture, i) => {
      const before = formsOf(END)[i] ?? picture;
      const old = new Map(labelsOf(before).map((text) => [text.key, wordsOf(text)]));
      const changed = labelsOf(picture).filter((text) => old.get(text.key) !== wordsOf(text));
      expect(changed).toHaveLength(1);
      expect(["Oslo", "Lima", "Kyiv"]).toContain(moved?.to);
      expect(changed.map(wordsOf)).toEqual([moved?.to]);
      expect(changed.map(({ key }) => old.get(key))).toEqual([moved?.from]);
      const bright = picture.surfaces.filter(({ light }) => light > 0.5).map(({ key }) => key);
      const names = bright.map((key) => textOf(picture, `${key}-name`));
      expect(names.filter((name) => name !== undefined)).toEqual([pilot?.name]);
      const flights = bright.filter((key) => key.startsWith("flight-"));
      expect(flights.map((key) => textOf(picture, `${key}-id`))).toEqual(
        own.map(() => `${pilot?.id}`),
      );
    });
  });

  test.prop([index])(
    "has a click area on the row, and a second click moves the pilot back",
    (pick) => {
      for (const picture of formsOf({ ...END, pick })) {
        expect(picture.areas).toHaveLength(ALL_PILOTS.length);
        picture.areas.forEach(({ label, corners, pressed, set }, i) => {
          expect(label).toContain(ALL_PILOTS[i]?.name);
          expect(pressed).toBe(i === pick - 1);
          expect(set).toEqual({ pick: i === pick - 1 ? 0 : i + 1 });
          const key = ["pilot-0-0", "pilot-1-0", "chen", "pilot-2-0", "pilot-3-0"][i] ?? "";
          const { left, right, top, bottom } = boxOf(picture, key);
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          expectCloseVector(
            [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)],
            [left, right, top, bottom],
          );
        });
      }
    },
  );
});

describe("the picture", () => {
  test.prop([params])("stays inside of its edges in both forms", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
  });

  test.prop([params])("shows the same in both forms", (p) => {
    const [wide, tall] = formsOf(p).map(({ surfaces, labels, areas, moving }) => ({
      surfaces: surfaces.map(({ key, light }) => [key, light]),
      moving: moving?.surfaces.map(({ key }) => key),
      labels: labels.map(({ key, parts, strength }) => [key, parts, strength]),
      areas: areas.map(({ label, pressed, set }) => [label, pressed, set]),
    }));
    expect(tall).toEqual(wide);
  });

  test.prop([params])("has one name for each part, and never the color of the answer", (p) => {
    for (const picture of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
      expect(JSON.stringify(picture)).not.toContain('"answer"');
    }
  });

  test.prop([params])("has dark words on a bright row, and light words on a quiet row", (p) => {
    for (const picture of formsOf(p)) {
      for (const { key, light } of picture.surfaces) {
        const words = picture.labels.filter((text) => text.key.startsWith(`${key}-`));
        const own = words.filter(
          ({ key: word }) => !word.startsWith("chen-below") || key !== "chen",
        );
        for (const { parts } of own) {
          expect(parts.map(({ tone }) => tone)).toEqual([inkOn(light)]);
        }
      }
    }
  });

  test.prop([params, params])("depends only on the parameters", (p, other) => {
    const before = JSON.stringify(model(p));
    model(other);
    expect(JSON.stringify(model({ ...p }))).toBe(before);
  });
});

describe("the steps", () => {
  // The scene for a person who changes nothing, ten times in each second.
  const moments = Array.from({ length: Math.floor(scene.duration * 10) }, (_, i) => {
    const { params: values, caption } = scene.frame(i / 10, {});
    return {
      t: i / 10,
      caption,
      p: values as OnceParams,
      picture: model(values as OnceParams).drawing,
    };
  });
  const lastWith = (words: string) => {
    const found = moments.filter(({ caption }) => caption.includes(words)).at(-1);
    if (found === undefined) {
      throw new Error(`No caption has the words "${words}".`);
    }
    return found;
  };
  const brightIn = (picture: Picture): string[] =>
    picture.surfaces.filter(({ light }) => light > 0.5).map(({ key }) => key);

  it("say what the picture shows", () => {
    expect(lastWith("also pilot 10").picture.lines.map(({ key }) => key)).toEqual(["link"]);
    // The base of the pilot with only one row stands in another row, too. But it is another fact.
    const alone = lastWith("No other row is pilot 40");
    expect(textOf(alone.picture, "cover-4")).toBe("?");
    expect(ROWS.filter((row) => idOf(row) === "40")).toHaveLength(1);
    expect(ROWS.filter((row) => cellsOf(row)[1] === "Oslo")).toHaveLength(3);
    expect(textOf(lastWith("is not a copy").picture, `${keyOf(4)}-base`)).toBe("Oslo");
    const two = lastWith("now two bases").picture;
    expect(textOf(two, `${keyOf(0)}-base`)).not.toBe(textOf(two, `${keyOf(1)}-base`));
    const both = lastWith("each copy must change").picture;
    expect(textOf(both, `${keyOf(0)}-base`)).toBe(textOf(both, `${keyOf(1)}-base`));
  });

  it("name all pilots with two rows, and only these are bright then", () => {
    const { caption, picture } = lastWith("stand here twice");
    const twice = BLOCKS.filter((rows) => rows.length === 2);
    const names = twice.map(([j = 0]) => cellsOf(ROWS[j])[0]);
    expect(caption).toBe(`${names[0]}, ${names[1]} and ${names[2]} stand here twice.`);
    expect(brightIn(picture)).toEqual(twice.flat().map(keyOf));
  });

  it("change one word when the first pilot moves back", () => {
    const [before, after] = [lastWith("Now Chen has a row"), lastWith("moves back")];
    const old = new Map(labelsOf(before.picture).map((text) => [text.key, wordsOf(text)]));
    const changed = labelsOf(after.picture).filter((text) => old.get(text.key) !== wordsOf(text));
    expect(changed.map(wordsOf)).toEqual(["Oslo"]);
    expect(brightIn(after.picture)).toEqual(["pilot-0-0", "pilot-0-1", "flight-0-0", "flight-1-0"]);
  });

  it("change only the light that comes next, so no other light shows on the way", () => {
    const numbers = moments.map(({ p }) => p.light);
    const stops = numbers.filter((n, i) => Number.isInteger(n) && n !== numbers[i - 1]);
    for (const [i, n] of stops.entries()) {
      expect(i === 0 || n - (stops[i - 1] ?? 0) === 1 || n === stops[i - 1]).toBe(true);
    }
  });
});
