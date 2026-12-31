import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose } from "../test/approx";
import { anyNumber, between, real } from "../test/arbitraries";
import {
  clamp,
  hasStarted,
  mix,
  mixAll,
  smooth,
  smoother,
  staggered,
  unit,
  within,
} from "./motion";

/** Two numbers, the smaller one first. */
function ordered(numbers: fc.Arbitrary<number>): fc.Arbitrary<readonly [number, number]> {
  return fc.tuple(numbers, numbers).map(([a, b]) => (a <= b ? [a, b] : [b, a]));
}

/** A number near the range from 0 to 1. Some values are outside of it. */
const nearUnit = fc.oneof(between(0, 1), real(3));

describe("clamp and mix", () => {
  test.prop([real(100), ordered(real(100))])(
    "clamp gives the nearest number in the range",
    (x, [min, max]) => {
      const y = clamp(x, min, max);
      expect(y >= min && y <= max).toBe(true);
      expect(Math.abs(y - x)).toBe(Math.max(min - x, x - max, 0));
    },
  );

  test.prop([real(100), real(100), between(0, 1)])(
    "mix goes in a straight line from a to b",
    (a, b, k) => {
      expect(mix(a, b, 0)).toBe(a);
      expectClose(mix(a, b, 1) + 1000, b + 1000);
      expectClose(mix(a, b, k) + mix(a, b, 1 - k) + 1000, a + b + 1000);
    },
  );
});

describe("unit", () => {
  test.prop([anyNumber()])("gives a number from 0 to 1 for any number", (x) => {
    const u = unit(x);
    expect(u >= 0 && u <= 1).toBe(true);
  });

  test.prop([between(0, 1)])("does not change a number from 0 to 1", (x) => {
    expect(unit(x)).toBe(x);
  });

  test.prop([real(1000)])("gives 0 below 0 and 1 above 1", (x) => {
    if (x < 0) {
      expect(unit(x)).toBe(0);
    }
    if (x > 1) {
      expect(unit(x)).toBe(1);
    }
  });

  it("gives 0 for NaN, and the ends for the infinities", () => {
    expect(unit(Number.NaN)).toBe(0);
    expect(unit(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(unit(Number.POSITIVE_INFINITY)).toBe(1);
  });
});

describe("mixAll", () => {
  const places = fc.record({
    at: fc.tuple(real(), real()),
    sizes: fc.array(real(), { minLength: 2, maxLength: 2 }),
    anchor: fc.constantFrom("start", "end"),
  });

  test.prop([places, places, between(0, 1)])(
    "moves each number, and keeps everything else",
    (a, b, k) => {
      const now = mixAll(a, b, k);
      expect(now).toEqual({
        at: [mix(a.at[0], b.at[0], k), mix(a.at[1], b.at[1], k)],
        sizes: a.sizes.map((size, i) => mix(size, b.sizes[i] ?? 0, k)),
        anchor: a.anchor,
      });
      expect(mixAll(a, b, 0)).toEqual(a);
    },
  );
});

describe("smooth", () => {
  it("is 0 at 0, 1 at 1 and 0.5 at 0.5", () => {
    expect(smooth(0)).toBe(0);
    expect(smooth(1)).toBe(1);
    expect(smooth(0.5)).toBe(0.5);
  });

  test.prop([anyNumber()])("stays from 0 to 1 for any number", (k) => {
    const s = smooth(k);
    expect(s >= 0 && s <= 1).toBe(true);
  });

  test.prop([ordered(nearUnit)])("never falls when k grows", ([low, high]) => {
    expect(smooth(low)).toBeLessThanOrEqual(smooth(high));
  });

  test.prop([real(1000)])("is 0 below 0 and 1 above 1", (k) => {
    if (k <= 0) {
      expect(smooth(k)).toBe(0);
    }
    if (k >= 1) {
      expect(smooth(k)).toBe(1);
    }
  });

  // From the comment of the function: slow start and slow end.
  // A straight line also has the values 0, 0.5 and 1, but it is not slow at the ends.
  test.prop([between(0, 1)])(
    "is behind k in the first half and ahead of k in the second half",
    (k) => {
      if (k > 0 && k < 0.5) {
        expect(smooth(k)).toBeLessThan(k);
      }
      if (k > 0.5 && k < 1) {
        expect(smooth(k)).toBeGreaterThan(k);
      }
    },
  );
});

describe("smoother", () => {
  test.prop([ordered(nearUnit)])("goes from 0 to 1 and never falls", ([low, high]) => {
    expect([smoother(-1), smoother(0), smoother(1), smoother(2)]).toEqual([0, 0, 1, 1]);
    expect(smoother(low)).toBeLessThanOrEqual(smoother(high) + 1e-12);
  });

  test.prop([between(0, 1)])("has a softer start than `smooth`, and the same soft end", (k) => {
    expectClose(smoother(k) + smoother(1 - k), 1);
    if (k > 0.001 && k < 0.499) {
      expect(smoother(k)).toBeLessThan(smooth(k));
    }
  });
});

describe("hasStarted", () => {
  it("is true from the first moment that a person can see", () => {
    expect([1.9, 2, 2 + 1e-12, 2.001, 3].map((now) => hasStarted(2, now))).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
    expect(hasStarted(0, 5.921189464667496e-16)).toBe(false);
  });
});

describe("within", () => {
  const part = fc
    .tuple(between(0, 5), between(0.1, 3))
    .map(([from, length]) => [from, from + length]);

  test.prop([real(10), part])(
    "is 0 before the part, 1 after it, and even in it",
    (k, [from = 0, to = 1]) => {
      const share = within(k, from, to);
      expect(within(from, from, to)).toBe(0);
      expect(within(to, from, to)).toBe(1);
      expectClose(mix(from, to, share) + 1, clamp(k, from, to) + 1);
    },
  );
});

describe("staggered", () => {
  const count = fc.integer({ min: 1, max: 40 });
  const overlap = fc.oneof(between(0.05, 6), fc.constantFrom(1, 1.6, 2.2, 2.5));
  const progress = fc.oneof(between(0, 1), fc.constantFrom(0, 1));

  /** The smallest progress at which the item is above the level. Found by halving. */
  function momentAbove(level: number, index: number, items: number, lap: number): number {
    let low = 0;
    let high = 1;
    for (let step = 0; step < 60; step += 1) {
      const middle = (low + high) / 2;
      if (staggered(middle, index, items, lap) > level) {
        high = middle;
      } else {
        low = middle;
      }
    }
    return high;
  }

  test.prop([anyNumber(), anyNumber(), anyNumber(), anyNumber()])(
    "stays from 0 to 1 for any input",
    (p, index, items, lap) => {
      const s = staggered(p, index, items, lap);
      expect(s >= 0 && s <= 1).toBe(true);
    },
  );

  test.prop([count, overlap])("is 0 for every item at progress 0", (items, lap) => {
    for (let index = 0; index < items; index += 1) {
      expect(staggered(0, index, items, lap)).toBe(0);
    }
  });

  test.prop([count, overlap])("is 1 for every item at progress 1", (items, lap) => {
    for (let index = 0; index < items; index += 1) {
      // The last item can be one rounding step below 1.
      expectClose(staggered(1, index, items, lap), 1);
    }
  });

  test.prop([ordered(progress), count, overlap])(
    "never falls when the progress grows",
    ([low, high], items, lap) => {
      for (let index = 0; index < items; index += 1) {
        expect(staggered(low, index, items, lap)).toBeLessThanOrEqual(
          staggered(high, index, items, lap),
        );
      }
    },
  );

  test.prop([progress, count, overlap])(
    "an item with a smaller index is never behind an item with a greater index",
    (p, items, lap) => {
      for (let index = 1; index < items; index += 1) {
        expect(staggered(p, index - 1, items, lap)).toBeGreaterThanOrEqual(
          staggered(p, index, items, lap),
        );
      }
    },
  );

  // From the comment of the function: the items start one after the other.
  test.prop([fc.integer({ min: 2, max: 12 }), between(1, 4)])(
    "an item starts when the item before it has done 1 / overlap of its way",
    (items, lap) => {
      for (let index = 1; index < items; index += 1) {
        const start = momentAbove(0, index, items, lap);
        expect(start).toBeGreaterThan(momentAbove(0, index - 1, items, lap));
        expectClose(staggered(start, index - 1, items, lap), 1 / lap, 1e-6);
      }
    },
  );
});
