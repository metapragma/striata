/**
 * A store that keeps old versions. Ada changes values, and Ben reads them.
 *
 * A change has a start and a finish. All values that it writes become versions at
 * its finish, together. A time is a number of minutes: 2 is 9:02.
 */

export type Row = "shop" | "web" | "shirts";
export const ROWS: readonly Row[] = ["shop", "web", "shirts"];

/** The value of each row before the first change. */
export const FIRST: Readonly<Record<Row, number>> = { shop: 60, web: 60, shirts: 10 };

export interface Write {
  readonly row: Row;
  readonly at: number;
  readonly value: number;
}

/** The work of Ada: some writes between a start and a finish. */
export interface Change {
  readonly start: number;
  readonly finish: number;
  readonly writes: readonly Write[];
}

/** A value from the finish of its change to the finish of the next change. */
export interface Version {
  readonly value: number;
  readonly from: number;
  readonly to: number;
}

/** The versions of a row, in the order of time. The first one was always there. */
export function versionsOf(row: Row, changes: readonly Change[]): readonly Version[] {
  const made = changes
    .flatMap(({ finish, writes }) => {
      const last = writes.filter((write) => write.row === row).at(-1);
      return last === undefined ? [] : [{ value: last.value, from: finish }];
    })
    .sort((a, b) => a.from - b.from);
  return [{ value: FIRST[row], from: Number.NEGATIVE_INFINITY }, ...made].map((version, i) => ({
    ...version,
    to: made[i]?.from ?? Number.POSITIVE_INFINITY,
  }));
}

/** The version that was the last finished one at a time. */
export function versionAt(versions: readonly Version[], time: number): Version {
  const found = versions.find(({ from, to }) => from <= time && time < to);
  if (found === undefined) {
    throw new Error(`No version at ${time}.`);
  }
  return found;
}

/** Ben reads a row at a time. */
export interface Read {
  readonly row: Row;
  readonly at: number;
}

/**
 * What Ben gets for each read. `kept`: the store keeps old versions, and Ben gets the
 * ones of the start. Without them, Ben gets the version that is there at the read.
 */
export function getsOf(
  reads: readonly Read[],
  changes: readonly Change[],
  kept: boolean,
): readonly Version[] {
  const start = Math.min(...reads.map(({ at }) => at));
  return reads.map(({ row, at }) => versionAt(versionsOf(row, changes), kept ? start : at));
}

/** The time in which all of these versions were the last ones, together. Null: there was no such moment. */
export function sharedMoment(versions: readonly Version[]): readonly [number, number] | null {
  const from = Math.max(...versions.map((version) => version.from));
  const to = Math.min(...versions.map((version) => version.to));
  return from < to ? [from, to] : null;
}

/** Ben reads the shop at 9:02 and the web at 9:05. */
export const READS: readonly Read[] = [
  { row: "shop", at: 2 },
  { row: "web", at: 5 },
];

const both = (value: number, start: number, finish: number, shop: number, web: number): Change => ({
  start,
  finish,
  writes: [
    { row: "shop", at: shop, value },
    { row: "web", at: web, value },
  ],
});

/** Ada changes both prices while Ben is at work. */
export const BETWEEN: Change = both(80, 3, 4, 3.3, 3.6);
/** Ada starts before Ben, and is not finished when Ben starts. */
export const BEFORE: Change = both(80, 1, 4, 1.35, 3);
/** With one place for each price, Ada waits from 9:03 until Ben is done. */
export const WAITING: Change = both(80, 5, 5.8, 5.2, 5.5);
/** Ada changes the prices once more. */
export const AGAIN: Change = both(70, 4.2, 5.2, 4.5, 4.8);

/**
 * The changes of the last step. Each one starts and ends between two reads of Ben, so
 * Ben never meets a price that is not finished. The number of shirts changes alone.
 */
const quick = (minute: number) => ({ start: minute + 0.05, finish: minute + 0.25 });
const written = (minute: number, row: Row, value: number): Write => ({
  row,
  at: minute + 0.15,
  value,
});
export const DAY: readonly Change[] = [
  { ...quick(2), writes: [written(2, "shop", 80), written(2, "web", 80)] },
  { ...quick(3), writes: [written(3, "shirts", 9)] },
  { ...quick(4), writes: [written(4, "shop", 70), written(4, "web", 70)] },
];
/** The times at which Ben can start in the last step. */
export const STARTS = [1, 2, 3, 4] as const;
/** Ben needs one minute from one read to the next one. */
export const readsFrom = (start: number): readonly Read[] =>
  ROWS.map((row, i) => ({ row, at: start + i }));
/** The first minute, not before the start of Ben, at which the values of the last step were true together. */
export function momentOf(start: number, kept: boolean): number | null {
  const shared = sharedMoment(getsOf(readsFrom(start), DAY, kept));
  return shared === null ? null : Math.max(start, Math.ceil(shared[0]));
}
