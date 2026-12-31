import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, label, type Place } from "../math/drawing";
import { real } from "./arbitraries";
import { doubleKeys, jumpsOf, outsideOf, textsOnTexts } from "./picture";

const EMPTY: Drawing<"red"> = {
  boxes: [],
  surfaces: [],
  lines: [],
  dots: [],
  labels: [],
  areas: [],
};
const RIGHT = 80;

/** One part of each kind, with one of its places at `at`, and the name that the search gives to it. */
function partsAt(at: Place): (readonly [name: string, drawing: Drawing<"red">])[] {
  const row = { outline: [[0, 0], at] as const, tone: "red", light: 1, strength: 1 } as const;
  const line = { points: [[0, 0], at] as const, width: 1, tone: "red", strength: 1 } as const;
  const word = label("a", at, "1", "red", "data", { size: 1e-9 });
  const plate = { key: "a", corners: [[0, 0], at] as const };
  const area = { ...plate, label: "Click here.", pressed: false, tabStop: true, set: {} };
  const dot = { key: "a", at, radius: 1e-9, tone: "red", strength: 1 } as const;
  const none = { plates: [], surfaces: [], lines: [], labels: [] };
  // The middle of the box is in the picture, and its corner is at the place.
  const middle: Place = [at[0] / 2, at[1] / 2];
  const size = [Math.abs(at[0]), Math.abs(at[1])] as const;
  return [
    ["box 0", { ...EMPTY, boxes: [{ at: middle, size, tone: "red" }] }],
    ["a", { ...EMPTY, surfaces: [{ key: "a", ...row }] }],
    ["a", { ...EMPTY, lines: [{ key: "a", ...line }] }],
    ["a", { ...EMPTY, dots: [dot] }],
    ["a", { ...EMPTY, labels: [word] }],
    ["a", { ...EMPTY, areas: [area] }],
    ["a", { ...EMPTY, moving: { ...none, plates: [plate] } }],
    ["a", { ...EMPTY, moving: { ...none, surfaces: [{ key: "a", ...row }] } }],
    ["a", { ...EMPTY, moving: { ...none, lines: [{ key: "a", ...line }] } }],
    ["a", { ...EMPTY, moving: { ...none, dots: [dot] } }],
    ["a", { ...EMPTY, moving: { ...none, labels: [word] } }],
  ];
}

describe("the search for parts outside of the picture", () => {
  const place = fc
    .tuple(real(100), real(70))
    // A place that is almost on the edge says nothing about the search.
    .filter(([x, y]) => Math.abs(Math.abs(x) - RIGHT) > 1e-6 && Math.abs(Math.abs(y) - 50) > 1e-6);

  test.prop([place])("finds each kind of part, and only outside", (at) => {
    const outside = Math.abs(at[0]) > RIGHT || Math.abs(at[1]) > 50;
    for (const [name, drawing] of partsAt(at)) {
      expect(outsideOf(drawing, RIGHT)).toEqual(outside ? [name] : []);
    }
  });

  test("knows the size of a dot", () => {
    const outside = (at: Place, radius: number): boolean =>
      outsideOf({ ...EMPTY, dots: [{ key: "a", at, radius, tone: "red", strength: 1 }] }, RIGHT)
        .length > 0;
    expect([outside([79, 0], 0.9), outside([79, 0], 1.1)]).toEqual([false, true]);
    expect([outside([0, -49], 0.9), outside([0, -49], 1.1)]).toEqual([false, true]);
  });

  test("knows the size of the letters of a text", () => {
    const outside = (x: number, y: number, words: string): boolean =>
      outsideOf(
        {
          ...EMPTY,
          labels: [label("a", [x, y], words, "red", "value", { anchor: "start", size: 10 })],
        },
        RIGHT,
      ).length > 0;
    expect([outside(68.3, 0, "10"), outside(68.5, 0, "10")]).toEqual([false, true]);
    // Narrow letters need less space.
    expect([outside(65, 0, "illi"), outside(65, 0, "adda")]).toEqual([false, true]);
    // Only a letter such as "p" goes below the baseline.
    expect([outside(0, 47, "Ada"), outside(0, 47, "Gap")]).toEqual([false, true]);
    expect([outside(0, 47.7, "Ada"), outside(0, -45, "Ada")]).toEqual([true, true]);
  });
});

describe("the search for words on words", () => {
  const word = (key: string, at: Place, words = key, strength = 1) =>
    label(key, at, words, "red", "value", { size: 4, strength });
  const plate = (key: string, [x, y]: Place) => ({
    key,
    outline: [
      [x - 10, y - 5],
      [x + 10, y + 5],
    ] as const,
    tone: "red" as const,
    light: 1,
    strength: 1,
  });
  const none = { plates: [], surfaces: [], lines: [], labels: [] };
  const [ada, ben] = [word("Ada", [0, 0]), word("Ben", [1, 1])];

  test.prop([real(20), real(20)])("finds two words that are near each other", (x, y) => {
    const found = textsOnTexts({ ...EMPTY, labels: [ada, word("Ben", [x, y])] });
    if (Math.abs(x) < 4 && Math.abs(y) < 2) {
      expect(found).toEqual(["Ada on Ben"]);
    } else if (Math.abs(x) > 9 || Math.abs(y) > 4) {
      expect(found).toEqual([]);
    }
  });

  test("knows when a person sees only one of them", () => {
    const labels = [ada, ben];
    expect(textsOnTexts({ ...EMPTY, labels })).toHaveLength(1);
    // A row that moves covers both of them.
    const cover = { ...none, surfaces: [plate("a", [0, 0])] };
    expect(textsOnTexts({ ...EMPTY, labels, moving: cover })).toEqual([]);
    const beside = { ...none, surfaces: [plate("a", [30, 0])] };
    expect(textsOnTexts({ ...EMPTY, labels, moving: beside })).toHaveLength(1);
    // The other word is almost gone.
    expect(textsOnTexts({ ...EMPTY, labels: [ada, word("Ben", [1, 1], "Ben", 0.1)] })).toEqual([]);
    // The words of two rows that move.
    expect(textsOnTexts({ ...EMPTY, moving: { ...none, labels } })).toHaveLength(1);
  });
});

test("the search for a key that is there two times looks into each list", () => {
  for (const [, drawing] of partsAt([1, 1])) {
    const two = Object.fromEntries(
      Object.entries(drawing).map(([list, parts]) => [
        list,
        Array.isArray(parts)
          ? [...parts, ...parts]
          : Object.fromEntries(
              Object.entries(parts).map(([own, some]) => [
                own,
                [...(some as readonly unknown[]), ...(some as readonly unknown[])],
              ]),
            ),
      ]),
    ) as unknown as Drawing<"red">;
    expect(doubleKeys(drawing)).toEqual([]);
    expect(doubleKeys(two)).toEqual(drawing.boxes.length > 0 ? [] : ["a"]);
  }
});

describe("the film test", () => {
  /** A row, its light and a line, each from 0 to 1 in the film. */
  const pictureOf = (strength: number, light: number, line: number): Drawing<"red"> => {
    const outline: readonly Place[] = [
      [0, 0],
      [9, 9],
    ];
    return {
      ...EMPTY,
      surfaces: [{ key: "a", outline, tone: "red", light, strength }],
      lines: [{ key: "a", points: outline, width: 1, tone: "red", strength: line }],
    };
  };
  const atOnce = (k: number) => (k < 0.5 ? 0 : 1);

  it("finds a part and a light that come at once", () => {
    const keysOf = (jumps: readonly string[]) => jumps.map((jump) => jump.replace(/ at .*/, ""));
    expect(keysOf(jumpsOf((k) => pictureOf(atOnce(k), 0, 0), 1))).toEqual(["surface a"]);
    expect(keysOf(jumpsOf((k) => pictureOf(1, atOnce(k), 0), 1))).toEqual(["light a"]);
    expect(keysOf(jumpsOf((k) => pictureOf(1, 1, atOnce(k)), 1))).toEqual([]);
    expect(keysOf(jumpsOf((k) => pictureOf(1, 1, atOnce(k)), 1, "lines too"))).toEqual(["line a"]);
  });

  it("has nothing against a part that comes fast but softly", () => {
    const softly = (k: number) => Math.min(1, Math.max(0, 20 * (k - 0.5)));
    const film = (k: number) => pictureOf(softly(k), softly(k), softly(k));
    expect(jumpsOf(film, 1, "lines too")).toEqual([]);
  });
});
