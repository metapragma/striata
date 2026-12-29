import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose, expectCloseVector } from "../test/approx";
import { between as from, real } from "../test/arbitraries";
import { between, handOver, label, type Place, partial, shifted } from "./drawing";

const place: fc.Arbitrary<Place> = fc.tuple(real(80), real(45));
const share = fc.oneof(fc.constantFrom(0, 1), from(0, 1));
const line = fc.array(place, { minLength: 1, maxLength: 12 });

function lengthOf(points: readonly Place[]): number {
  return points.slice(1).reduce((sum, [x, y], i) => {
    const [x0, y0] = points[i] ?? [x, y];
    return sum + Math.hypot(x - x0, y - y0);
  }, 0);
}

describe("places", () => {
  test.prop([place, place, share])(
    "a place between two places divides their distance",
    (a, b, k) => {
      const c = between(a, b, k);
      expectClose(lengthOf([a, c]) + 1, k * lengthOf([a, b]) + 1);
      expectClose(lengthOf([c, b]) + 1, (1 - k) * lengthOf([a, b]) + 1);
    },
  );

  test.prop([place, real(50), real(50)])(
    "a shift to the right and down adds to x and y",
    (a, dx, dy) => {
      const [x, y] = shifted(a, dx, dy);
      expectCloseVector([x - a[0], y - a[1]], [dx, dy], 1e-6);
    },
  );
});

describe("a part of a line", () => {
  test.prop([line])("is the line itself at 1, and its start at 0", (points) => {
    expect(partial(points, 1)).toEqual(points);
    expect(lengthOf(partial(points, 0))).toBe(0);
    expect(partial(points, 0)[0]).toEqual(points[0]);
  });

  test.prop([line, share, share])("grows along the line, and never leaves it", (points, k1, k2) => {
    const [short, long] = [partial(points, Math.min(k1, k2)), partial(points, Math.max(k1, k2))];
    expect(lengthOf(short)).toBeLessThanOrEqual(lengthOf(long) + 1e-9);
    // All points but the last one are points of the line. The last one is between two of them.
    const [before, end] = [points.slice(0, long.length - 1), long.at(-1)];
    expect(long.slice(0, -1)).toEqual(before);
    const [a, b] = [points[long.length - 2], points[long.length - 1]];
    if (a !== undefined && b !== undefined && end !== undefined) {
      expectClose(lengthOf([a, end, b]) + 1, lengthOf([a, b]) + 1);
    }
  });

  test.prop([line, fc.nat(12)])("has the share of its points", (points, n) => {
    const last = points.length - 1;
    fc.pre(n <= last && last > 0);
    expectCloseVector(partial(points, n / last).at(-1) ?? [], points[n] ?? []);
  });
});

describe("a text", () => {
  it("has one color, or parts with their own colors", () => {
    expect(label("a", [1, 2], "x", "red", "note")).toEqual({
      key: "a",
      at: [1, 2],
      anchor: "middle",
      parts: [{ text: "x", tone: "red" }],
      style: "note",
      strength: 1,
      strong: false,
    });
    const parts = [
      { text: "x", tone: "red" },
      { text: "y", tone: "blue" },
    ];
    expect(label("a", [1, 2], parts, "red", "note", { strength: 0.5 })).toMatchObject({
      parts,
      strength: 0.5,
    });
  });

  test.prop([share, share])("goes away at one place before it comes back at another", (k1, k2) => {
    const [early, late] = [handOver(Math.min(k1, k2)), handOver(Math.max(k1, k2))];
    expect(late.before).toBeLessThanOrEqual(early.before);
    expect(late.after).toBeGreaterThanOrEqual(early.after);
    expect(early.before * early.after).toBe(0);
    expect(handOver(0)).toEqual({ before: 1, after: 0 });
    expect(handOver(1)).toEqual({ before: 0, after: 1 });
  });
});
