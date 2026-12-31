/** The rows of the table, the sorted runs, and the merges that make one run out of them. */

/** The rows of a page: their numbers. */
export type Page = readonly number[];
/** Pages with all their rows in order. */
export type Run = readonly Page[];

/** The table on the disk, page after page. Our own data: each number from 1 to 24 one time. */
export const PAGES: readonly Page[] = [
  [5, 13],
  [23, 2],
  [21, 8],
  [11, 14],
  [10, 16],
  [9, 20],
  [24, 12],
  [19, 1],
  [6, 18],
  [17, 3],
  [4, 22],
  [15, 7],
];
const ON_A_PAGE = 2;
export const COUNT = PAGES.length * ON_A_PAGE;
/** The numbers of all rows, in order. */
export const NUMBERS: readonly number[] = PAGES.flat().toSorted((a, b) => a - b);

/** With fewer places, a merge is not possible: one is for the output, and two are for the runs. */
export const FEWEST = 3;

const groupsOf = <Item>(items: readonly Item[], size: number): readonly (readonly Item[])[] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );

/** All rows of these pages in order, on new pages. This is a sort in memory, and also a merge. */
const inOrder = (pages: readonly Page[]): Run =>
  groupsOf(
    pages.flat().toSorted((a, b) => a - b),
    ON_A_PAGE,
  );

/** The pages that fill the memory, load after load. */
export const loadsOf = (places: number): readonly (readonly Page[])[] => groupsOf(PAGES, places);

/** The sorted runs after each pass. The first pass sorts the loads. Each merge needs one place for its output. */
export function passesOf(places: number): readonly (readonly Run[])[] {
  const passes: (readonly Run[])[] = [loadsOf(places).map(inOrder)];
  for (let runs = passes[0] ?? []; runs.length > 1; ) {
    runs = groupsOf(runs, places - 1).map((group) => inOrder(group.flat()));
    passes.push(runs);
  }
  return passes;
}

/** Each pass reads each page one time. */
export const readsOf = (places: number): number => PAGES.length * passesOf(places).length;

/** The simplest way: for each row of the result, look at all pages for the smallest row that is left. */
export const SIMPLE = COUNT * PAGES.length;

/**
 * The front of a run: its first page that has a row after `last`. Only this page must be in memory.
 * Undefined: all rows of the run are out.
 */
export const frontOf = (run: Run, last: number): Page | undefined =>
  run.find((page) => page.some((row) => row > last));

/** One merge of some runs into a longer one. */
export interface Merge {
  readonly from: readonly Run[];
  readonly to: Run;
}
/** All merges, in the order in which the memory does them. */
export const mergesOf = (places: number): readonly Merge[] =>
  passesOf(places)
    .slice(0, -1)
    .flatMap((runs) =>
      groupsOf(runs, places - 1).map((from) => ({ from, to: inOrder(from.flat()) })),
    );
