import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose } from "../../../test/approx";
import { anyNumber, between, real } from "../../../test/arbitraries";
import {
  hasMark,
  MARK_COLUMNS,
  MARK_LIMIT,
  MARK_ROWS,
  permutation,
  places,
  smooth,
  staggered,
  toggleMark,
  unit,
} from "./order";

/** The numbers 0, 1, ..., n - 1. */
function inOrder(n: number): number[] {
  const list: number[] = [];
  for (let i = 0; i < n; i += 1) {
    list.push(i);
  }
  return list;
}

/** Two numbers, the smaller one first. */
function ordered(numbers: fc.Arbitrary<number>): fc.Arbitrary<readonly [number, number]> {
  return fc.tuple(numbers, numbers).map(([a, b]) => (a <= b ? [a, b] : [b, a]));
}

/** A number near the range from 0 to 1. Some values are outside of it. */
const nearUnit = fc.oneof(between(0, 1), real(3));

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

describe("permutation", () => {
  // Small counts occur often: with 2 or 3 items a shuffle gives the original order easily.
  const count = fc.oneof(
    fc.constantFrom(2, 3),
    fc.integer({ min: 0, max: 8 }),
    fc.integer({ min: 0, max: 60 }),
    fc.constantFrom(1000, 1200),
  );
  const seed = fc.oneof(
    fc.integer({ min: -12, max: 12 }),
    fc.integer(),
    fc.maxSafeInteger(),
    fc.constantFrom(2 ** 32, -(2 ** 32), 2 ** 33, 2 ** 40),
  );

  test.prop([count, seed])("has the places 0 to n - 1, each one time", (n, s) => {
    const sorted = [...permutation(n, s)].sort((a, b) => a - b);
    expect(sorted).toEqual(inOrder(n));
  });

  test.prop([count])("is the original order for the seed 0", (n) => {
    expect(permutation(n, 0)).toEqual(inOrder(n));
  });

  test.prop([count, seed])("is not the original order for another whole seed", (n, s) => {
    fc.pre(n >= 2 && s !== 0);
    expect(permutation(n, s)).not.toEqual(inOrder(n));
  });

  test.prop([count, seed])("gives the same order for the same input", (n, s) => {
    expect(permutation(n, s)).toEqual(permutation(n, s));
  });

  it("has no place for no items and one place for one item", () => {
    expect(permutation(0, 5)).toEqual([]);
    expect(permutation(1, 5)).toEqual([0]);
  });

  // From the comment of the parameter "order": each next whole number is another order.
  // The scene uses the seeds 0 to 3 for 5 or 6 pilots and for 5 to 7 rows of flies.
  it("gives four different orders for the seeds 0 to 3", () => {
    for (const n of [5, 6, 7]) {
      const orders = new Set<string>();
      for (let s = 0; s <= 3; s += 1) {
        orders.add(permutation(n, s).join(","));
      }
      expect(orders.size).toBe(4);
    }
  });
});

describe("places", () => {
  const count = fc.integer({ min: 0, max: 40 });
  const wholeOrder = fc.integer({ min: 0, max: 30 });

  test.prop([count, wholeOrder])("at a whole number k it is permutation(n, k)", (n, k) => {
    expect(places(n, k)).toEqual(permutation(n, k));
  });

  test.prop([count, wholeOrder, between(0, 1)])(
    "between k and k + 1 each item is on the straight line between its two places",
    (n, k, u) => {
      const from = permutation(n, k);
      const to = permutation(n, k + 1);
      const now = places(n, k + u);
      expect(now).toHaveLength(n);
      for (let i = 0; i < n; i += 1) {
        const a = from[i] ?? Number.NaN;
        const b = to[i] ?? Number.NaN;
        expectClose(now[i] ?? Number.NaN, a + (b - a) * u);
      }
    },
  );

  it("is half of the way at k + 0.5", () => {
    const from = permutation(6, 1);
    const to = permutation(6, 2);
    const half = inOrder(6).map((i) => ((from[i] ?? Number.NaN) + (to[i] ?? Number.NaN)) / 2);
    expect(places(6, 1.5)).toEqual(half);
  });

  const negative = fc.oneof(between(-1000, 0), between(-1, 0)).filter((order) => order < 0);

  test.prop([count, negative])("a negative order counts as 0", (n, order) => {
    expect(places(n, order)).toEqual(inOrder(n));
  });

  test.prop([count])("NaN and an infinite order count as 0", (n) => {
    expect(places(n, Number.NaN)).toEqual(inOrder(n));
    expect(places(n, Number.POSITIVE_INFINITY)).toEqual(inOrder(n));
    expect(places(n, Number.NEGATIVE_INFINITY)).toEqual(inOrder(n));
  });
});

describe("marks", () => {
  type Cell = readonly [i: number, j: number];

  const cell: fc.Arbitrary<Cell> = fc.tuple(
    fc.integer({ min: 0, max: MARK_COLUMNS - 1 }),
    fc.integer({ min: 0, max: MARK_ROWS - 1 }),
  );
  /**
   * Any set of marks: a whole number from 0 to MARK_LIMIT. The remainder keeps
   * the generator in the safe integers also if MARK_LIMIT is wrong.
   */
  const marks = fc.oneof(
    fc.maxSafeNat().map((n) => n % (MARK_LIMIT + 1)),
    fc.constantFrom(0, 1, MARK_LIMIT, MARK_LIMIT - 1),
  );
  /** A cell with at least one index outside the range. Many of them are next to the range. */
  const outside: fc.Arbitrary<Cell> = fc.oneof(
    fc.tuple(
      fc.integer({ min: 0, max: MARK_COLUMNS - 1 }),
      fc.constantFrom(-2, -1, MARK_ROWS, MARK_ROWS + 1),
    ),
    fc.tuple(
      fc.constantFrom(-2, -1, MARK_COLUMNS, MARK_COLUMNS + 1),
      fc.integer({ min: 0, max: MARK_ROWS - 1 }),
    ),
    fc
      .tuple(fc.integer(), fc.integer())
      .filter(([i, j]) => i < 0 || i >= MARK_COLUMNS || j < 0 || j >= MARK_ROWS),
  );
  /** A number that is not good as a set or as an index. */
  const bad = fc.oneof(
    anyNumber(),
    real(10),
    real(1e15),
    fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1, 0.5, 2.5),
  );

  function allCells(): Cell[] {
    const cells: Cell[] = [];
    for (let i = 0; i < MARK_COLUMNS; i += 1) {
      for (let j = 0; j < MARK_ROWS; j += 1) {
        cells.push([i, j]);
      }
    }
    return cells;
  }

  /** The cells of a set, as texts. */
  function members(set: number): string[] {
    return allCells()
      .filter(([i, j]) => hasMark(set, i, j))
      .map(([i, j]) => `${i},${j}`);
  }

  function expectValidSet(set: number): void {
    expect(Number.isInteger(set)).toBe(true);
    expect(set).toBeGreaterThanOrEqual(0);
    expect(set).toBeLessThanOrEqual(MARK_LIMIT);
  }

  it("MARK_LIMIT is a safe integer", () => {
    expect(Number.isSafeInteger(MARK_LIMIT)).toBe(true);
    expect(MARK_LIMIT).toBeGreaterThan(0);
  });

  it("0 is the set without cells", () => {
    expect(members(0)).toEqual([]);
  });

  it("all cells can be in the set at the same time", () => {
    let set = 0;
    for (const [i, j] of allCells()) {
      set = toggleMark(set, i, j);
    }
    expectValidSet(set);
    expect(members(set)).toHaveLength(MARK_COLUMNS * MARK_ROWS);
  });

  test.prop([marks, cell])(
    "a toggle changes the membership of that cell and of no other cell",
    (set, [i, j]) => {
      const after = toggleMark(set, i, j);
      for (const [a, b] of allCells()) {
        const before = hasMark(set, a, b);
        expect(hasMark(after, a, b)).toBe(a === i && b === j ? !before : before);
      }
    },
  );

  test.prop([marks, cell])(
    "two toggles of the same cell give the set from before",
    (set, [i, j]) => {
      expect(toggleMark(toggleMark(set, i, j), i, j)).toBe(set);
    },
  );

  test.prop([fc.uniqueArray(cell, { selector: ([i, j]) => `${i},${j}` })])(
    "the set has exactly the cells that were toggled one time",
    (cells) => {
      let set = 0;
      for (const [i, j] of cells) {
        set = toggleMark(set, i, j);
      }
      expectValidSet(set);
      expect(members(set).sort()).toEqual(cells.map(([i, j]) => `${i},${j}`).sort());
    },
  );

  test.prop([marks, marks])("two different numbers are two different sets", (a, b) => {
    fc.pre(a !== b);
    expect(members(a)).not.toEqual(members(b));
  });

  it("no cell next to the range is in the full set, and a toggle of it changes nothing", () => {
    for (let i = -2; i <= MARK_COLUMNS + 1; i += 1) {
      for (let j = -2; j <= MARK_ROWS + 1; j += 1) {
        if (i >= 0 && i < MARK_COLUMNS && j >= 0 && j < MARK_ROWS) {
          continue;
        }
        expect(hasMark(MARK_LIMIT, i, j), `the cell ${i},${j}`).toBe(false);
        expect(toggleMark(MARK_LIMIT, i, j), `the cell ${i},${j}`).toBe(MARK_LIMIT);
        expect(toggleMark(0, i, j), `the cell ${i},${j}`).toBe(0);
      }
    }
  });

  test.prop([marks, outside])("a cell outside the range is never in the set", (set, [i, j]) => {
    expect(hasMark(set, i, j)).toBe(false);
    expect(hasMark(toggleMark(set, i, j), i, j)).toBe(false);
    // Also not in the set of all cells.
    expect(hasMark(MARK_LIMIT, i, j)).toBe(false);
  });

  test.prop([marks, outside])(
    "a toggle of a cell outside the range changes nothing",
    (set, [i, j]) => {
      expect(toggleMark(set, i, j)).toBe(set);
    },
  );

  test.prop([bad, fc.oneof(cell, outside)])(
    "the result is a whole number from 0 to MARK_LIMIT for a bad set",
    (set, [i, j]) => {
      expectValidSet(toggleMark(set, i, j));
    },
  );

  test.prop([marks, bad, bad])(
    "the result is a whole number from 0 to MARK_LIMIT for a bad cell",
    (set, i, j) => {
      expectValidSet(toggleMark(set, i, j));
    },
  );

  it("a toggle with an index that is not a number changes nothing", () => {
    expect(toggleMark(5, Number.NaN, 0)).toBe(5);
    expect(toggleMark(5, 0, Number.NaN)).toBe(5);
    expect(hasMark(MARK_LIMIT, Number.NaN, 0)).toBe(false);
    expect(hasMark(MARK_LIMIT, 0, Number.NaN)).toBe(false);
  });
});
