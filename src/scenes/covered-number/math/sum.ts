/**
 * An addition that a compiler can do without a value for each number. A number is a row of tiles. Behind the tiles
 * there can be a cover: the number n, and nobody knows its value. The machine looks at the front of one of the two
 * rows. A tile goes out, and the machine looks again. If the row is empty, the other row goes out whole.
 */

/** A length: some tiles, and behind them perhaps the number n. */
export interface Count {
  readonly tiles: number;
  readonly cover: boolean;
}
export type Side = "first" | "second";
export const SIDES = ["first", "second"] as const satisfies readonly Side[];
export const otherOf = (side: Side): Side => (side === "first" ? "second" : "first");

/** The two lengths, and the one that the addition looks at. */
export interface Sum {
  readonly first: Count;
  readonly second: Count;
  readonly looks: Side;
}

export type Sees = "a tile" | "empty" | "not known";
/** What the machine sees after some moves. */
export function seesAt(sum: Sum, moves: number): Sees {
  const { tiles, cover } = sum[sum.looks];
  return moves < tiles ? "a tile" : cover ? "not known" : "empty";
}

/** The moves until the end: one for each tile, and one for the other row. The cover stops the machine. */
export function movesOf(sum: Sum): number {
  let moves = 0;
  while (seesAt(sum, moves) === "a tile") {
    moves += 1;
  }
  return seesAt(sum, moves) === "empty" ? moves + 1 : moves;
}

/** What has come out: some tiles, and behind them the number n, or a sum that waits. */
export interface Result {
  readonly tiles: number;
  readonly behind: "nothing" | "n" | "sum";
}
/** The other row is out, too. */
export const isWhole = (sum: Sum, moves: number): boolean => moves > sum[sum.looks].tiles;

/** What is out at the end. */
export function resultOf(sum: Sum): Result {
  const [worked, other] = [sum[sum.looks], sum[otherOf(sum.looks)]];
  return isWhole(sum, movesOf(sum))
    ? { tiles: worked.tiles + other.tiles, behind: other.cover ? "n" : "nothing" }
    : { tiles: worked.tiles, behind: "sum" };
}

/** The length that the code promises: all tiles, and then n. It is the right number for each value of n. */
export const promisedOf = ({ first, second }: Sum): Count => ({
  tiles: first.tiles + second.tiles,
  cover: first.cover || second.cover,
});

/** The compiler sees that both lengths are the same: they have the same form. */
export function fits(sum: Sum): boolean {
  const [result, promised] = [resultOf(sum), promisedOf(sum)];
  return result.tiles === promised.tiles && result.behind === (promised.cover ? "n" : "nothing");
}

/**
 * A length in words. A tile in front of the cover is a number that the addition can look at. So the known part stands on the
 * side where the addition looks.
 */
export function wordsOf({ tiles, cover }: Count, looks: Side): string {
  if (!cover) {
    return `${tiles}`;
  }
  return tiles === 0 ? "n" : looks === "first" ? `${tiles} + n` : `n + ${tiles}`;
}

/** The sum that waits, in words: the cover, and all of the other row. */
export const waitingIn = ({ first, second, looks }: Sum): string =>
  looks === "first" ? `n + ${second.tiles}` : `${first.tiles} + n`;
