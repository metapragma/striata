/**
 * The world of the scene: a number for each day of some weeks, the pages with these numbers, and a
 * program that reads all of them. The processor keeps a few rows of the table in its list.
 */

/** Steps of each day, in thousands. Each row is a week, from Monday. The data is our own. */
export const STEPS: readonly (readonly number[])[] = [
  [6, 8, 5, 9, 7, 3, 4],
  [7, 5, 8, 6, 9, 2, 3],
  [5, 9, 6, 7, 8, 4, 2],
  [8, 6, 7, 5, 9, 3, 5],
  [4, 7, 9, 8, 6, 5, 3],
  [9, 5, 6, 8, 7, 2, 4],
  [6, 7, 8, 4, 9, 5, 2],
  [7, 8, 5, 9, 6, 4, 3],
];
export const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const;
export const WEEKS = STEPS.length;

/** The rows for which the list of the processor has a place. */
export const PLACES = 4;

/** How many weeks lie on one page. */
export type Size = 1 | 2;
export const SIZES: readonly Size[] = [1, 2];

/** The table of the program: the frame of each page. Large pages have another table. */
const FRAMES: Readonly<Record<Size, readonly number[]>> = {
  1: [41, 17, 63, 28, 90, 35, 72, 84],
  2: [12, 30, 25, 38],
};

export type Order = "weeks" | "days";
export const ORDERS: readonly Order[] = ["weeks", "days"];

/** A sum: how many weeks it has, in which order the program reads them, and how large a page is. */
export interface Run {
  readonly weeks: number;
  readonly order: Order;
  readonly size: Size;
}

export const pagesOf = ({ weeks, size }: Pick<Run, "weeks" | "size">): number =>
  Math.ceil(weeks / size);
export const pageOf = (week: number, size: Size): number => Math.floor(week / size);
export const frameOf = (page: number, size: Size): number => FRAMES[size][page] ?? 0;

/** A row in the list. `since`: the number of the read that brought it there. */
export interface Kept {
  readonly page: number;
  readonly since: number;
}

export interface Read {
  readonly week: number;
  readonly day: number;
  readonly page: number;
  /** True: the page was not in the list, so the program looked into the table. */
  readonly looks: boolean;
  /** The row that had to go. null: no row had to go. */
  readonly gone: Kept | null;
  /** The list before the read and after it, the newest row first. */
  readonly before: readonly Kept[];
  readonly after: readonly Kept[];
}

const placesOf = ({ weeks, order }: Run): readonly (readonly [week: number, day: number])[] => {
  const all = Array.from({ length: weeks }, (_, week) => week);
  const days = DAYS.map((_, day) => day);
  return order === "weeks"
    ? all.flatMap((week) => days.map((day) => [week, day] as const))
    : days.flatMap((day) => all.map((week) => [week, day] as const));
};

/**
 * All reads of a sum, in their order. If the list has no free place, the row goes that was not used
 * for the longest time.
 */
export function readsOf(run: Run): readonly Read[] {
  const used = new Map<number, number>();
  let kept: readonly Kept[] = [];
  return placesOf(run).map(([week, day], number) => {
    const page = pageOf(week, run.size);
    const before = kept;
    const looks = !before.some((row) => row.page === page);
    const full = looks && before.length === PLACES;
    const oldest = Math.min(...before.map((row) => used.get(row.page) ?? 0));
    const gone = full ? (before.find((row) => used.get(row.page) === oldest) ?? null) : null;
    if (looks) {
      kept = [{ page, since: number }, ...before.filter((row) => row !== gone)];
    }
    used.set(page, number);
    return { week, day, page, looks, gone, before, after: kept };
  });
}

export const lookUpsOf = (reads: readonly Read[]): number =>
  reads.filter(({ looks }) => looks).length;

/** The sum does not depend on the order. */
export const sumOf = (reads: readonly Read[]): number =>
  reads.reduce((sum, { week, day }) => sum + (STEPS[week]?.[day] ?? 0), 0);
