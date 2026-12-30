/** The two tables of the scene, and their join. The data is our own. */

export interface Language {
  /** The id of the pilot who speaks it. */
  readonly id: number;
  readonly language: string;
}

export interface Flight {
  /** The id of the pilot who flies it. */
  readonly id: number;
  readonly code: string;
  readonly day: "Mon" | "Tue" | "Fri";
}

export const SPEAKS: readonly Language[] = [
  { id: 10, language: "Danish" },
  { id: 10, language: "English" },
  { id: 10, language: "Polish" },
  { id: 20, language: "Spanish" },
  { id: 30, language: "Spanish" },
  { id: 50, language: "English" },
];

export const FLIES: readonly Flight[] = [
  { id: 10, code: "OS1", day: "Mon" },
  { id: 10, code: "OS2", day: "Fri" },
  { id: 20, code: "LM7", day: "Mon" },
  { id: 40, code: "OS1", day: "Fri" },
  { id: 50, code: "KV3", day: "Tue" },
  { id: 50, code: "KV4", day: "Fri" },
];

/** All rows with one id: the indexes of its rows in the two tables. */
export interface IdBox {
  readonly id: number;
  readonly rows: readonly number[];
  readonly columns: readonly number[];
}

const indexesOf = (table: readonly { readonly id: number }[], id: number): readonly number[] =>
  [...table.keys()].filter((i) => table[i]?.id === id);

/** One box for each id that is in one of the tables, in the order of the ids. */
export const BOXES: readonly IdBox[] = [...new Set([...SPEAKS, ...FLIES].map(({ id }) => id))]
  .sort((a, b) => a - b)
  .map((id) => ({ id, rows: indexesOf(SPEAKS, id), columns: indexesOf(FLIES, id) }));

/** A row of `speaks` and a row of `flies` that have the same id. */
export const isEqual = (i: number, j: number): boolean => SPEAKS[i]?.id === FLIES[j]?.id;

/** The rows with the same id as the row before them. Without them, each id is one time in `speaks`. */
export const REPEATED: readonly number[] = [...SPEAKS.keys()].filter(
  (i) => SPEAKS[i]?.id === SPEAKS[i - 1]?.id,
);
