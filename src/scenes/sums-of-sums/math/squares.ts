/** One square is one hour. The squares of a flight stand on each other, and they can level. */
import { FLIGHTS, HOURS } from "./totals";

/** The column of a square, from the left, and its height in the column. The lowest square is 0. */
export interface Spot {
  readonly column: number;
  readonly high: number;
}

/** Each square at its flight. */
export const AT_FLIGHT: readonly Spot[] = FLIGHTS.flatMap((column) =>
  Array.from({ length: HOURS[column] ?? 0 }, (_, high) => ({ column, high })),
);

/**
 * The squares of each group of columns level: the squares that are too high go to the free places, and the others
 * stay. The number of squares must be right for the number of columns.
 */
export function levelled(
  squares: readonly Spot[],
  groups: readonly (readonly number[])[],
): readonly Spot[] {
  const now = [...squares];
  for (const columns of groups) {
    const own = squares.flatMap(({ column }, i) => (columns.includes(column) ? [i] : []));
    const level = own.length / columns.length;
    if (!Number.isInteger(level)) {
      throw new Error(`${own.length} squares cannot level in ${columns.length} columns.`);
    }
    const highOf = (i: number): number => squares[i]?.high ?? 0;
    const free = Array.from({ length: level }, (_, high) =>
      columns.map((column) => ({ column, high })),
    )
      .flat()
      .filter((spot) => !own.some((i) => isAt(squares[i], spot)));
    own
      .filter((i) => highOf(i) >= level)
      .forEach((i, k) => {
        now[i] = free[k] ?? { column: 0, high: 0 };
      });
  }
  return now;
}
const isAt = (one: Spot | undefined, { column, high }: Spot): boolean =>
  one?.column === column && one.high === high;
