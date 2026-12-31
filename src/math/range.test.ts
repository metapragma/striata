import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { isIn, lengthOf, rangeAfter, rangeOf } from "./range";

/** A row of things, a range in it, and a place for a click. */
const clicked = fc.integer({ min: 1, max: 20 }).chain((count) => {
  const place = fc.integer({ min: 1, max: count });
  return fc.record({ count: fc.constant(count), a: place, b: place, click: place });
});

describe("a range", () => {
  test.prop([clicked])("has the places between its two ends", ({ count, a, b }) => {
    const range = rangeOf(a, b);
    expect(rangeOf(b, a)).toEqual(range);
    const places = Array.from({ length: count }, (_, i) => i + 1).filter((i) => isIn(range, i));
    expect(places).toHaveLength(lengthOf(range));
    expect([places[0], places.at(-1)]).toEqual([range.from, range.to]);
  });
});

describe("a click", () => {
  test.prop([clicked])("puts an end of the range on its place", ({ count, a, b, click }) => {
    const before = rangeOf(a, b);
    fc.pre(before.from < before.to || click !== before.from);
    const { from, to } = rangeAfter(before, click, count);
    expect(from).toBeLessThanOrEqual(to);
    expect([from, to]).toContain(click);
    if (isIn(before, click)) {
      expect(from).toBeGreaterThanOrEqual(before.from);
      expect(to).toBeLessThanOrEqual(before.to);
      if (click !== before.from && click !== before.to) {
        // The nearer end comes to the place, so the larger part of the range stays.
        const [left, right] = [click - before.from, before.to - click];
        expect(lengthOf({ from, to })).toBe(Math.max(left, right) + 1);
      }
    } else {
      // Outside of the range, the range grows.
      expect([from, to]).toEqual([Math.min(before.from, click), Math.max(before.to, click)]);
    }
  });

  test.prop([clicked])(
    "changes something, and comes to each single place and to all of them",
    ({ count, a, b, click }) => {
      fc.pre(count > 1);
      const before = rangeOf(a, b);
      expect(rangeAfter(before, click, count)).not.toEqual(before);
      // More clicks at the same place leave only this place. The next click selects all of them.
      let now = before;
      for (let clicks = 0; clicks < 3 && now.from < now.to; clicks++) {
        now = rangeAfter(now, click, count);
      }
      expect(now.from).toBe(now.to);
      expect(rangeAfter(now, now.from, count)).toEqual({ from: 1, to: count });
    },
  );
});
