/** Totals of parts, and the total of all rows from them. The data is our own. */
import { hasBit } from "../../../math/bits";

/** The hours of the six flights, from left to right. */
export const HOURS = [4, 6, 8, 1, 2, 3] as const;
/** The places of all flights. */
export const FLIGHTS: readonly number[] = HOURS.map((_, place) => place);
/** The places between two flights where a wall can stand. Place 0 is after the first flight. */
export const GAPS: readonly number[] = FLIGHTS.slice(0, -1);
const hoursOf = (flight: number): number => HOURS[flight] ?? 0;

/** The walls as one number: for a wall at a place, its bit is 1. */
export const wallAt = (walls: number, gap: number): boolean => hasBit(walls, 2 ** gap);
/** The same walls, but at this place there is a wall now if there was none, and none if there was one. */
export const turned = (walls: number, gap: number): number =>
  walls + (wallAt(walls, gap) ? -1 : 1) * 2 ** gap;

/** The flights of each machine. A wall stands between two machines. */
export function machinesOf(walls: number): readonly (readonly number[])[] {
  const starts = FLIGHTS.filter((flight) => flight === 0 || wallAt(walls, flight - 1));
  return starts.map((start, i) => FLIGHTS.slice(start, starts[i + 1] ?? FLIGHTS.length));
}

/** The small message about a set of flights. */
export interface Totals {
  readonly sum: number;
  readonly count: number;
  /** `null`: there is no flight. */
  readonly shortest: number | null;
}
export const totalsOf = (hours: readonly number[]): Totals => ({
  sum: hours.reduce((sum, one) => sum + one, 0),
  count: hours.length,
  shortest: hours.length === 0 ? null : Math.min(...hours),
});

/** The totals of all flights, only from the totals of the parts. */
export function together(parts: readonly Totals[]): Totals {
  const add = (what: "sum" | "count") => parts.reduce((sum, part) => sum + part[what], 0);
  const least = parts.flatMap(({ shortest }) => (shortest === null ? [] : [shortest]));
  return { sum: add("sum"), count: add("count"), shortest: totalsOf(least).shortest };
}
export const averageOf = ({ sum, count }: Totals): number | null =>
  count === 0 ? null : sum / count;

/** The usual error: the average of the averages, without the counts. */
export function averageOfAverages(parts: readonly Totals[]): number | null {
  const averages = parts.flatMap((part) => averageOf(part) ?? []);
  return averageOf(totalsOf(averages));
}

/** The flights of a machine that are still there if one flight goes. */
export const without = (flights: readonly number[], gone: number | null): readonly number[] =>
  flights.filter((flight) => flight !== gone);
export const totalsAt = (flights: readonly number[]): Totals => totalsOf(flights.map(hoursOf));

/**
 * The flights that a machine must read again to find its shortest one. If a longer flight goes, the old answer is
 * still right. If a flight goes that is as short as the answer, the message does not say if there is another one.
 */
export function readAgain(flights: readonly number[], gone: number | null): readonly number[] {
  const isLost =
    gone !== null && flights.includes(gone) && hoursOf(gone) === totalsAt(flights).shortest;
  return isLost ? without(flights, gone) : [];
}

/** The word for a value that is not there. */
export const NONE = "none";
/** A number in the picture, with at most one digit after the point. */
export const wordsFor = (value: number | null): string =>
  value === null ? NONE : `${Number(value.toFixed(1))}`;
