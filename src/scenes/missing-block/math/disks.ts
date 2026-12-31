/**
 * Four disks with one price each, and one extra disk. A price is a row of six bits. The extra row makes
 * the number of 1s in each column even. So one rule makes the extra row, and the same rule gives back
 * any one lost row from the others.
 */
import { hasBit } from "../../../math/bits";

/** The columns, from the first bit of a row to the last one. */
export const COLUMNS = [1, 2, 3, 4, 5, 6] as const;
export type Column = (typeof COLUMNS)[number];
/** So many different rows are possible: 64 with six bits. A row is a number from 0 to 63. */
export const VALUES = 2 ** COLUMNS.length;

/** The disks, from the top of the picture. The last one is the extra disk. */
export const DISKS = [1, 2, 3, 4, 5] as const;
export type Disk = (typeof DISKS)[number];
export const EXTRA = 5;
/** The disks with a price. */
export const DATA = [1, 2, 3, 4] as const;
export type DataDisk = (typeof DATA)[number];
export const isData = (disk: Disk): disk is DataDisk => disk !== EXTRA;

export const nameOf = (disk: Disk): string => (isData(disk) ? `disk ${disk}` : "extra disk");

/** The value of a 1 in this column. */
const worthOf = (column: Column): number => 2 ** (COLUMNS.length - column);
export const bitOf = (row: number, column: Column): 0 | 1 => (hasBit(row, worthOf(column)) ? 1 : 0);
/** The same row with another bit in one column. */
export const flipped = (row: number, column: Column): number =>
  row + (bitOf(row, column) === 1 ? -1 : 1) * worthOf(column);

/** The number of 1s of some rows in a column. */
export const onesIn = (rows: readonly number[], column: Column): number =>
  rows.filter((row) => bitOf(row, column) === 1).length;

/** The row that makes each column even: a 1 where the number of 1s is odd, and a 0 where it is even. */
export const restOf = (others: readonly number[]): number =>
  COLUMNS.filter((column) => onesIn(others, column) % 2 === 1)
    .map(worthOf)
    .reduce((sum, value) => sum + value, 0);

export type Prices = Readonly<Record<DataDisk, number>>;
/** The rows of all disks. */
export type Rows = Readonly<Record<Disk, number>>;
export const rowsOf = (prices: Prices): Rows => ({
  ...prices,
  [EXTRA]: restOf(DATA.map((disk) => prices[disk])),
});

/** How many answers for the lost rows agree with the other rows. All lost rows but one are free, and the last one follows. */
export const answersFor = (lost: number): number => VALUES ** Math.max(0, lost - 1);

/** The lost disks as one number, for a parameter that a click sets. */
const placeOf = (disk: Disk): number => 2 ** (disk - 1);
export const ALL_LOST = 2 ** DISKS.length - 1;
export const lostFrom = (number: number): readonly Disk[] =>
  DISKS.filter((disk) => hasBit(number, placeOf(disk)));
/** The same number, with one disk that breaks or that comes back. */
export const switched = (number: number, disk: Disk): number =>
  number + (hasBit(number, placeOf(disk)) ? -1 : 1) * placeOf(disk);

/** The story. Disk 3 gets another price, and a wrong bit comes on disk 1. */
export const FIRST: Prices = { 1: 60, 2: 25, 3: 43, 4: 40 };
export const LATER: Prices = { ...FIRST, 3: 46 };
/** Two other prices for the disks 2 and 4 that agree with the other disks. */
export const OTHER_PAIR = { 2: 30, 4: 47 } as const;
/** The column with the wrong bit. */
export const WRONG = 4;
/** The columns that change with the new price. */
export const CHANGED: readonly Column[] = COLUMNS.filter(
  (column) => bitOf(FIRST[3], column) !== bitOf(LATER[3], column),
);
