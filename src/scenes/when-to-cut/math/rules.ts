/**
 * The rules of the table, and what they say about two rows. A rule says: if two
 * rows are equal in some columns, they must be equal in one more part, too. The
 * rules come from the world, and not from the rows of the table.
 */
import { type AnyColumn, TABLE } from "../../../math/cut/table";

/** All columns, in the order of the picture. */
export const COLUMNS = [
  "name",
  "base",
  "id",
  "code",
  "day",
] as const satisfies readonly AnyColumn[];

/** A row of the table, or a row that can come. */
export type Values = Readonly<Record<AnyColumn, string>>;

interface Rule {
  readonly from: readonly AnyColumn[];
  readonly to: readonly AnyColumn[];
}

export const RULES: readonly Rule[] = [
  { from: ["id"], to: ["name", "base"] },
  { from: ["code", "day"], to: ["id"] },
];

/** All columns that must be equal in two rows that are equal in the columns of `start`. The book calls it the closure. */
export function mustBeEqual(start: readonly AnyColumn[]): readonly AnyColumn[] {
  const next = RULES.filter(({ from }) => from.every((column) => start.includes(column))).flatMap(
    ({ to }) => to.filter((column) => !start.includes(column)),
  );
  return next.length === 0
    ? COLUMNS.filter((column) => start.includes(column))
    : mustBeEqual([...start, ...next]);
}

/**
 * What a start says about the table. "everything": it is a key. "some": it is not a key, but a
 * rule decides more columns in it, so the table has a copy. "nothing": no rule applies.
 */
export type Result = "nothing" | "everything" | "some";

export interface Test {
  /** The columns that must be equal, too. */
  readonly more: readonly AnyColumn[];
  readonly result: Result;
  /** The start has more columns than a key needs. */
  readonly isMore: boolean;
}

export function resultOf(start: readonly AnyColumn[]): Test {
  const all = mustBeEqual(start);
  const more = all.filter((column) => !start.includes(column));
  const applies = RULES.some(({ from }) => from.every((column) => all.includes(column)));
  const result = all.length === COLUMNS.length ? "everything" : applies ? "some" : "nothing";
  const isMore = start.some(
    (column) => mustBeEqual(start.filter((other) => other !== column)).length === COLUMNS.length,
  );
  return { more, result, isMore };
}

const valuesOf = (row: Readonly<Record<AnyColumn, string | number>>): Values => ({
  name: `${row.name}`,
  base: `${row.base}`,
  id: `${row.id}`,
  code: row.code as string,
  day: row.day as string,
});

export const ROWS: readonly Values[] = TABLE.map(valuesOf);

/** The new row: another Ada. With the id of the first Ada, it breaks a rule. */
export const GUEST: Values = { name: "Ada", base: "Lima", id: "60", code: "LM7", day: "Fri" };

/** Two rows do not break a rule. */
export function canStandTogether(a: Values, b: Values): boolean {
  return RULES.every(
    ({ from, to }) =>
      from.some((column) => a[column] !== b[column]) ||
      to.every((column) => a[column] === b[column]),
  );
}

/** The columns in which two rows are equal. */
export const equalIn = (a: Values, b: Values): readonly AnyColumn[] =>
  COLUMNS.filter((column) => a[column] === b[column]);

const [FIRST = GUEST] = ROWS;

/** The first row of each pair. */
export { FIRST };

/** More rows that can come. With them, there is a second row for each start. */
const PILOTS = [
  ...ROWS,
  GUEST,
  { ...GUEST, base: "Oslo", id: "70" },
] as const satisfies readonly Values[];
const CODES = [...new Set(ROWS.map(({ code }) => code))];
const DAYS = ["Mon", "Tue", "Fri", "Wed"] as const;
const CANDIDATES: readonly Values[] = [
  ...ROWS,
  GUEST,
  ...PILOTS.flatMap((pilot) =>
    CODES.flatMap((code) => DAYS.map((day): Values => ({ ...pilot, code, day }))),
  ),
];

/**
 * A second row that is equal to the first one only where it must be equal. If the
 * table has such a row, it is this one. If not, it is a row that can come.
 */
export function secondFor(start: readonly AnyColumn[]): Values {
  const all = mustBeEqual(start);
  const found = CANDIDATES.find(
    (row) =>
      equalIn(FIRST, row).length === all.length &&
      all.every((column) => FIRST[column] === row[column]) &&
      ROWS.every((other) => canStandTogether(row, other)),
  );
  return found ?? FIRST;
}
