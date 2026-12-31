/** The table of the scene, and its groups. The data is our own. */

export interface Flight {
  /** The id of the pilot who flies it. */
  readonly id: number;
  readonly code: string;
  readonly day: "Mon" | "Tue" | "Fri";
  readonly hours: number;
}

/** The rows as they came in. Rows with one id do not stand together. */
export const FLIES: readonly Flight[] = [
  { id: 10, code: "OS1", day: "Mon", hours: 3 },
  { id: 20, code: "LM7", day: "Mon", hours: 4 },
  { id: 50, code: "KV3", day: "Tue", hours: 6 },
  { id: 10, code: "OS2", day: "Fri", hours: 5 },
  { id: 40, code: "OS1", day: "Fri", hours: 3 },
  { id: 50, code: "KV4", day: "Fri", hours: 3 },
];

export type ColumnName = keyof Flight;
export const COLUMNS = ["id", "code", "day", "hours"] as const satisfies readonly ColumnName[];
/** The columns that a person can group by. The first one is the column of the steps. */
export const KEYS = ["id", "code", "day"] as const satisfies readonly ColumnName[];
export type Key = (typeof KEYS)[number];

/** All rows with one value of the key: the indexes of the rows. */
export interface Group {
  readonly value: string | number;
  readonly rows: readonly number[];
}

/**
 * One group for each value of the key, in the order in which the values come first
 * in the table. So the groups are not sorted, and a group is never empty.
 */
export const groupsBy = (key: Key): readonly Group[] =>
  [...new Set(FLIES.map((row) => row[key]))].map((value) => ({
    value,
    rows: [...FLIES.keys()].filter((i) => FLIES[i]?.[key] === value),
  }));
