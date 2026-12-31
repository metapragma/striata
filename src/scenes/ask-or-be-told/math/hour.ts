/**
 * The gate of a flight changes one time in an hour. The airline knows it at once. The phone has a copy
 * of the gate, and it hears of the change when a message arrives: the answer to its next question, or
 * a call from the airline. All times are minutes after 9:00.
 */

/** The hour is drawn a little longer than 60 minutes, so a piece without an end goes on after 10:00. */
export const END = 63;
/** A call needs one minute. A question gets its answer at once. */
const CALL = 1;

/** The minute of the change in each row. */
export const CHANGES = Array.from({ length: 12 }, (_, row) => 1 + 5 * row);
/** The row of the first hour in the story, and the row that loses its call. */
export const STORY_ROW = 5;
export const LOST_ROW = 4;
export const changeOf = (row: number): number => {
  const change = CHANGES[row];
  if (change === undefined) {
    throw new Error(`There is no row ${row}.`);
  }
  return change;
};

/** The times between two questions that a person can choose. 0: the phone asks nothing. */
export const PERIODS: readonly number[] = [0, 30, 20, 10];

/** How the phone can hear of a change. */
export interface Ways {
  /** The minutes between two questions. 0: the phone asks nothing. */
  readonly every: number;
  readonly calls: boolean;
  /** The row that loses its call, or null. */
  readonly lost: number | null;
}

/** The minute of the first message after a change, or null: no message comes. */
export function newsAfter(change: number, every: number, isCalled: boolean): number | null {
  const news = [
    ...(every === 0 ? [] : [(Math.floor(change / every) + 1) * every]),
    ...(isCalled ? [change + CALL] : []),
  ];
  return news.length === 0 ? null : Math.min(...news);
}
/** The minute at which the copy of this row is no longer old, or null: it stays old. */
export const endOf = (row: number, { every, calls, lost }: Ways): number | null =>
  newsAfter(changeOf(row), every, calls && lost !== row);

/** How long the copy is old in this row, or null: without a limit. */
export function oldFor(row: number, ways: Ways): number | null {
  const end = endOf(row, ways);
  return end === null ? null : end - changeOf(row);
}

/** The longest time of all rows, or null: a row has no limit. */
export function longestOf(ways: Ways): number | null {
  const all = CHANGES.map((_, row) => oldFor(row, ways));
  const known = all.filter((time) => time !== null);
  return known.length < all.length ? null : Math.max(...known);
}

/** The times of the questions in the hour. */
export const questionsOf = (every: number): readonly number[] =>
  every === 0 ? [] : Array.from({ length: 60 / every }, (_, i) => (i + 1) * every);

/** 26 is 9:26, and 60 is 10:00. */
export const clock = (minute: number): string =>
  `${9 + Math.floor(minute / 60)}:${String(minute % 60).padStart(2, "0")}`;
