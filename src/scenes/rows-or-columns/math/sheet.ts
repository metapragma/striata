/** The table, its two cuts into blocks, and the blocks that a question must read. */
import { hasBit } from "../../../math/bits";

export const COLUMNS = ["day", "shop", "item", "size", "count", "price"] as const;

/** Twelve sales, in the order of the days. */
export const SALES = [
  ["Mon", "Rome", "tea", "S", "2", "4"],
  ["Mon", "Oslo", "milk", "L", "1", "2"],
  ["Mon", "Rome", "bread", "M", "3", "3"],
  ["Tue", "Oslo", "tea", "S", "1", "4"],
  ["Tue", "Rome", "rice", "L", "2", "5"],
  ["Tue", "Rome", "milk", "S", "1", "2"],
  ["Tue", "Oslo", "tea", "M", "4", "4"],
  ["Wed", "Oslo", "bread", "M", "1", "3"],
  ["Wed", "Rome", "rice", "S", "2", "5"],
  ["Thu", "Oslo", "tea", "L", "1", "4"],
  ["Thu", "Rome", "milk", "L", "3", "2"],
  ["Thu", "Oslo", "rice", "M", "1", "5"],
] as const satisfies readonly (readonly string[])[];

/** A table of the same size: what each user may do with each file. r: read, w: write. */
export const FILES = ["notes", "photo", "mail", "report", "song", "log"] as const;
export const USERS = "Ada Bob Cem Dua Eva Fay Gus Hal Ida Jon Kim Leo".split(" ");
export const RIGHTS = [
  ["rw", "r", "", "rw", "r", ""],
  ["", "r", "rw", "r", "", ""],
  ["r", "", "", "", "rw", "r"],
  ["", "rw", "r", "r", "", ""],
  ["r", "r", "", "", "r", "rw"],
  ["", "", "rw", "rw", "r", ""],
  ["rw", "r", "r", "r", "", "r"],
  ["r", "", "", "", "r", ""],
  ["", "rw", "", "r", "", "r"],
  ["r", "", "r", "", "rw", ""],
  ["", "r", "rw", "", "", "r"],
  ["r", "", "", "rw", "r", ""],
] as const satisfies readonly (readonly string[])[];

export const CUTS = ["across", "down"] as const;
export type Cut = (typeof CUTS)[number];

/** A block has room for so many cells. */
export const ROOM = 12;
const CELLS = SALES.length * COLUMNS.length;
export const BLOCKS = CELLS / ROOM;
/** So many rows are in one block if the sheet is cut across. */
export const ROWS_IN_BLOCK = ROOM / COLUMNS.length;

/** The cells of some columns, for all rows or for one row. Columns and rows have numbers from 1. */
export interface Question {
  readonly columns: readonly number[];
  /** 0: all rows. */
  readonly row: number;
}

export const needsColumn = ({ columns }: Question, column: number): boolean =>
  columns.includes(column);
export const needsRow = ({ row }: Question, one: number): boolean => row === 0 || row === one;

/** The number of the block that has this cell. */
export const blockOf = (cut: Cut, row: number, column: number): number =>
  cut === "across" ? Math.ceil(row / ROWS_IN_BLOCK) : column;

/** The cells that a question needs. */
export const cellsOf = (question: Question): readonly (readonly [row: number, column: number])[] =>
  SALES.flatMap((_, i) =>
    needsRow(question, i + 1) ? question.columns.map((column) => [i + 1, column] as const) : [],
  );

/** The numbers of the blocks that a question must read, in order. */
export const blocksOf = (cut: Cut, question: Question): readonly number[] =>
  [...new Set(cellsOf(question).map(([row, column]) => blockOf(cut, row, column)))].sort(
    (a, b) => a - b,
  );

/** So many cells come with the first `blocks` blocks of a question, and the question does not need them. */
export const wasteOf = (cut: Cut, question: Question, blocks: number): number => {
  const read = blocksOf(cut, question).slice(0, blocks);
  const needed = cellsOf(question).filter(([row, column]) =>
    read.includes(blockOf(cut, row, column)),
  );
  return ROOM * read.length - needed.length;
};

/** Equal neighbours in a list: their value, the number of the first one, and how many there are. */
export interface Run {
  readonly value: string;
  readonly first: number;
  readonly long: number;
}
export function runsOf(values: readonly string[]): readonly Run[] {
  const starts = values.flatMap((value, i) => (value === values[i - 1] ? [] : [i + 1]));
  return starts.map((first, i) => ({
    value: values[first - 1] ?? "",
    first,
    long: (starts[i + 1] ?? values.length + 1) - first,
  }));
}

/** The days of the sales, in groups of equal neighbours. */
export const DAYS = runsOf(SALES.map(([day]) => day));
/** The same groups after the day of this sale has changed. */
export const CHANGE = { sale: 5, day: "Fri" } as const;
export const DAYS_AFTER = runsOf(
  SALES.map(([day], i) => (i + 1 === CHANGE.sale ? CHANGE.day : day)),
);

/** A set of columns as one number: column 1 counts 1, column 2 counts 2, column 3 counts 4. */
export const bitOf = (column: number): number => 2 ** (column - 1);
export const ALL_COLUMNS = 2 ** COLUMNS.length - 1;
export const columnsIn = (number: number): readonly number[] =>
  COLUMNS.map((_, i) => i + 1).filter((column) => hasBit(number, bitOf(column)));
/** After a click on a column: it comes or goes. If it was the only one, all columns come. */
export const columnsAfter = (number: number, column: number): number => {
  const bit = bitOf(column);
  return number === bit
    ? ALL_COLUMNS
    : columnsIn(number).includes(column)
      ? number - bit
      : number + bit;
};
