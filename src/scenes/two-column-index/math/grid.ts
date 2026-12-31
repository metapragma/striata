/** A table with one row for each hour of five days, and an index on two columns. */
import { isIn, lengthOf, type Range } from "../../../math/range";

/** The two columns. */
export const COLUMNS = ["day", "hour"] as const;
export type Column = (typeof COLUMNS)[number];
export const otherOf = (column: Column): Column => (column === "day" ? "hour" : "day");

/** The names of the values, in order. A value is its place in this list, from 1. */
export const VALUES: Readonly<Record<Column, readonly string[]>> = {
  day: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  hour: ["9", "10", "11", "12", "13", "14"],
};
export const countOf = (column: Column): number => VALUES[column].length;

/** A row of the table: one value of each column. */
export type Row = Readonly<Record<Column, number>>;

/** The rows in the order of an index: first the one column, and for equal values the other one. */
export function indexOn(first: Column): readonly Row[] {
  const second = otherOf(first);
  return VALUES[first].flatMap((_, i) =>
    VALUES[second].map(
      (_, k): Row => (first === "day" ? { day: i + 1, hour: k + 1 } : { day: k + 1, hour: i + 1 }),
    ),
  );
}

/** A question: neighbouring values of each column. One value is also a range. */
export type Question = Readonly<Record<Column, Range>>;

export const wants = (question: Question, row: Row): boolean =>
  COLUMNS.every((column) => isIn(question[column], row[column]));
export const rowsFor = (question: Question): number =>
  lengthOf(question.day) * lengthOf(question.hour);

/** The rows of a question in the order of an index, as pieces of neighbours. The places start at 1. */
export function piecesOf(index: readonly Row[], question: Question): readonly Range[] {
  const pieces: Range[] = [];
  for (const [i, row] of index.entries()) {
    const last = pieces.at(-1);
    if (!wants(question, row)) {
      continue;
    }
    if (last?.to === i) {
      pieces[pieces.length - 1] = { from: last.from, to: i + 1 };
    } else {
      pieces.push({ from: i + 1, to: i + 1 });
    }
  }
  return pieces;
}
