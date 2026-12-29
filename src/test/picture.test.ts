import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { type Drawing, label, type Place } from "../math/drawing";
import { real } from "./arbitraries";
import { outsideOf } from "./picture";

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
