/**
 * A shop has four things, and each one is a row with a price. Ada counts the things in a range of
 * prices two times. Between the two counts, Ben wants to add a book. The locks of Ada decide if
 * Ben must wait. All prices are whole numbers, and no two rows have the same price.
 */

export const NAMES = ["pen", "cap", "mug", "bag"] as const;
export type Name = (typeof NAMES)[number];
export interface Row {
  readonly name: Name;
  readonly price: number;
}
/** The rows, from the lowest price to the highest one. */
export const ROWS: readonly Row[] = [
  { name: "pen", price: 5 },
  { name: "cap", price: 12 },
  { name: "mug", price: 17 },
  { name: "bag", price: 26 },
];
/** The range of Ada: both ends are in it. */
export const RANGE = { least: 10, most: 20 } as const;
export const isInRange = (price: number): boolean => price >= RANGE.least && price <= RANGE.most;
export const FOUND: readonly Row[] = ROWS.filter(({ price }) => isInRange(price));

/** The prices for the book of Ben. Each one is an example of another case. */
export const PRICES = [3, 8, 14, 19, 23] as const;
export type Price = (typeof PRICES)[number];

/**
 * The locks of Ada. `row`: only the found rows. `wide`: the same rows, and each lock reaches
 * back to the row before. `more`: also the next row after the range, with a wide lock.
 */
export type Locks = "row" | "wide" | "more";
export const LOCKS: readonly Locks[] = ["row", "wide", "more"];

/** The first row after a price. Null: there is none. */
export const nextRow = (price: number): Row | null => ROWS.find((row) => row.price > price) ?? null;
/** The price of the row before this row. */
export const priceBefore = (row: Row): number =>
  ROWS.findLast(({ price }) => price < row.price)?.price ?? 0;
/** The row that also gets a lock in `more`. */
export const AFTER_RANGE: Row | null = nextRow(RANGE.most);

export const lockedRows = (locks: Locks): readonly Row[] =>
  locks === "more" && AFTER_RANGE !== null ? [...FOUND, AFTER_RANGE] : FOUND;

/** The prices in the range where a new row meets no wide lock of the found rows. */
export const OPEN: readonly number[] = Array.from(
  { length: RANGE.most - RANGE.least + 1 },
  (_, i) => RANGE.least + i,
).filter(
  (price) => !ROWS.some((row) => row.price === price) && !FOUND.some((row) => row.price > price),
);

export interface Day {
  readonly price: Price;
  readonly locks: Locks;
  /** Ben asks the next row for its lock. With row locks, nobody asks for a place without a row. */
  readonly asks: boolean;
  readonly waits: boolean;
  readonly isInRange: boolean;
  /** What Ada finds, the first time and the second time. */
  readonly counts: readonly [first: number, second: number];
}

export function dayOf(price: Price, locks: Locks): Day {
  const next = nextRow(price);
  const asks = locks !== "row";
  const waits = asks && next !== null && lockedRows(locks).includes(next);
  const first = FOUND.length;
  return {
    price,
    locks,
    asks,
    waits,
    isInRange: isInRange(price),
    counts: [first, first + (isInRange(price) && !waits ? 1 : 0)],
  };
}
