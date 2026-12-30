import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expectClose } from "../test/approx";
import { between, real } from "../test/arbitraries";
import { edgesOf } from "./drawing";
import {
  AWAY,
  afterOther,
  boxAt,
  cornersOf,
  reachBetween,
  spot,
  THERE,
  textIn,
  wire,
} from "./parts";

const places = fc.tuple(real(80), real(50));
const sizes = fc.tuple(between(10, 40), between(10, 40));
const parts = between(0, 1);
const reaches = fc.record({ part: parts, strength: parts });

describe("a box from its corner", () => {
  test.prop([places, sizes, between(0, 5)])(
    "has its corners at the given places",
    (at, size, r) => {
      const { outline } = boxAt("box", at, size, r, "tone");
      const corners = cornersOf(at, size);
      for (const axis of [0, 1] as const) {
        const [drawn, given] = [outline, corners].map((all) => all.map((place) => place[axis]));
        expectClose(Math.min(...(drawn ?? [])) + 100, at[axis] + 100);
        expectClose(Math.max(...(drawn ?? [])) + 100, at[axis] + size[axis] + 100);
        expect(Math.min(...(given ?? []))).toBe(at[axis]);
        expect(Math.max(...(given ?? []))).toBe(at[axis] + size[axis]);
      }
    },
  );
});

describe("a wire", () => {
  test.prop([places, places, parts, real(10), fc.constantFrom("down", "sideways")])(
    "goes from its start, and arrives at its end when all of it is there",
    (from, to, part, dip, leaves) => {
      const whole = wire("wire", from, to, THERE, "tone", { dip, leaves });
      expect(whole.line.points[0]).toEqual(from);
      const end = whole.line.points.at(-1);
      expectClose((end?.[0] ?? 0) + 100, to[0] + 100);
      expectClose((end?.[1] ?? 0) + 100, to[1] + 100);
      expect(whole.dots.map(({ at, strength }) => [at, strength])).toEqual([
        [from, 1],
        [to, 1],
      ]);
      const some = wire("wire", from, to, { part: 0.99 * part, strength: 1 }, "tone", {
        dip,
        leaves,
      });
      expect(some.dots[1]?.strength).toBe(0);
    },
  );

  test.prop([places, places])("leaves its ends to the sides, or up and down", (from, to) => {
    fc.pre(Math.abs(from[0] - to[0]) > 1 && Math.abs(from[1] - to[1]) > 1);
    for (const [leaves, axis] of [
      ["sideways", 1],
      ["down", 0],
    ] as const) {
      const { points } = wire("wire", from, to, THERE, "tone", { leaves }).line;
      const first =
        Math.abs((points[1]?.[axis] ?? 0) - from[axis]) / Math.abs(to[axis] - from[axis]);
      expect(first).toBeLessThan(0.01);
    }
  });

  test.prop([reaches, reaches, parts])("does not run back when it goes", (before, after, k) => {
    const now = reachBetween(before, after, k);
    expect(now.part).toBeGreaterThanOrEqual(before.part);
    expect(reachBetween(THERE, AWAY, k).part).toBe(1);
    expectClose(now.strength + 1, before.strength + k * (after.strength - before.strength) + 1);
  });
});

describe("a text in a box", () => {
  test.prop([places, between(20, 40)])("starts at its spot, or ends at it", (at, width) => {
    const [left] = edgesOf(textIn("a", at, width, spot(2, 7, "value", 5), "Rome", "tone"));
    expectClose(left + 100, at[0] + 2 + 100);
    const [, right] = edgesOf(textIn("b", at, width, spot(2, 7, "value", 5, "end"), "8", "tone"));
    expectClose(right + 100, at[0] + width - 2 + 100);
  });
});

describe("a text at the place of another one", () => {
  test.prop([parts])("does not show before the other one is away", (k) => {
    expect(Math.min(afterOther(k), afterOther(1 - k))).toBe(0);
    expect(afterOther(1)).toBe(1);
  });
});
