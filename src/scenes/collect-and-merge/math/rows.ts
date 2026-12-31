/** The rows on the disk, the new rows, the sorted runs, and what a search and a merge must do with them. */

/** The rows that are on the disk at the start. Our own data. */
export const OLD: readonly number[] = [4, 7, 13, 16, 18, 21, 24];
/** The new rows in the order in which they come. The memory has room for one load. */
export const LOADS: readonly (readonly number[])[] = [
  [14, 3, 20, 9],
  [6, 17, 2, 22],
  [11, 5, 19, 15],
  [8, 23, 1, 12],
];
export const COUNT = 24;
/** The numbers from 1 to 24. One of them has no row. */
export const NUMBERS: readonly number[] = Array.from({ length: COUNT }, (_, i) => i + 1);

/** The old way: a page of the index has the rows of six numbers. */
const NUMBERS_ON_A_PAGE = 6;
export const PAGES: readonly (readonly number[])[] = Array.from({ length: 4 }, (_, i) =>
  NUMBERS.slice(i * NUMBERS_ON_A_PAGE, (i + 1) * NUMBERS_ON_A_PAGE),
);

const inOrder = (rows: readonly number[]): readonly number[] => rows.toSorted((a, b) => a - b);

/** The lines of the picture: the memory, the runs from the newest one to the oldest one, and the result of a merge. */
export const LINES = ["memory", "run 4", "run 3", "run 2", "run 1", "old", "new"] as const;
export type LineId = (typeof LINES)[number];

export interface Run {
  readonly id: LineId;
  readonly rows: readonly number[];
}

const runOf = (load: number): Run => ({
  id: `run ${load}` as LineId,
  rows: inOrder(LOADS[load - 1] ?? []),
});
/** The runs on the disk after so many loads, from the newest one to the oldest one. */
export const runsAfter = (loads: number): readonly Run[] => [
  ...LOADS.slice(0, loads)
    .map((_, i) => runOf(i + 1))
    .toReversed(),
  { id: "old", rows: OLD },
];

/**
 * The runs after all loads and one merge. `merged`: so many of the oldest runs are merged with the
 * old rows. 0: there is no merge.
 */
export function runsWith(merged: number): readonly Run[] {
  const all = runsAfter(LOADS.length);
  const stay = all.slice(0, LOADS.length - merged);
  const go = all.slice(LOADS.length - merged);
  return merged === 0
    ? all
    : [...stay, { id: "new", rows: inOrder(go.flatMap(({ rows }) => rows)) }];
}

export interface Search {
  /** The runs that the search looks at, from the newest one. */
  readonly looks: readonly LineId[];
  /** The run that has the row. Null: no run has it. */
  readonly found: LineId | null;
}
/** A search goes from the newest run to the oldest one, and stops at the first find. */
export function searchFor(runs: readonly Run[], number: number): Search {
  const place = runs.findIndex(({ rows }) => rows.includes(number));
  return {
    looks: runs.slice(0, place < 0 ? runs.length : place + 1).map(({ id }) => id),
    found: runs[place]?.id ?? null,
  };
}

/** Each new row is written one time with its run. */
export const WRITTEN_ONCE = LOADS.flat().length;
/** The rows that one merge writes. */
export const writtenBy = (merged: number): number =>
  merged === 0 ? 0 : OLD.length + LOADS.slice(0, merged).flat().length;
/** The rows that are written if each load goes from the memory into the one run on the disk at once. */
export const AT_ONCE: readonly number[] = LOADS.map((_, i) => writtenBy(i + 1));

/**
 * Three ways to merge. `looks`: the most runs that a search looks at, and after "then" the same after
 * the merge. `written`: all rows that are written.
 */
export const WAYS = [
  { name: "no merge", looks: `${runsWith(0).length}`, written: WRITTEN_ONCE },
  {
    name: "one merge",
    looks: `${runsWith(0).length}, then ${runsWith(LOADS.length).length}`,
    written: WRITTEN_ONCE + writtenBy(LOADS.length),
  },
  {
    name: "merge each time",
    looks: `${runsWith(LOADS.length).length}`,
    written: AT_ONCE.reduce((a, b) => a + b, 0),
  },
] as const;
