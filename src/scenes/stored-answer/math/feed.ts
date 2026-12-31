/** Who writes, who reads, and the trips of the posts between them in one day. The data is our own. */
import { hasBit } from "../../../math/bits";

/** `posts`: how many posts in one day. `newest`: the number of the newest post at the start. */
export const WRITERS = [
  { name: "Ada", posts: 1, newest: 3 },
  { name: "Bo", posts: 2, newest: 4 },
  { name: "Cy", posts: 6, newest: 9 },
] as const;
/** `reads`: how often the reader opens the feed in one day. */
export const READERS = [
  { name: "Dee", reads: 8 },
  { name: "Eli", reads: 4 },
  { name: "Fay", reads: 1 },
] as const;

/** A line: this reader wants the posts of this writer. */
export interface Wish {
  readonly writer: number;
  readonly reader: number;
}
export const WISHES: readonly Wish[] = [
  { writer: 0, reader: 0 },
  { writer: 0, reader: 1 },
  { writer: 1, reader: 0 },
  { writer: 1, reader: 1 },
  { writer: 1, reader: 2 },
  { writer: 2, reader: 0 },
  { writer: 2, reader: 2 },
];
export const LINES: readonly number[] = WISHES.map((_, line) => line);

/** The names at the two ends of a line. */
export const namesOf = ({ writer, reader }: Wish) => ({
  writer: WRITERS[writer]?.name ?? "",
  reader: READERS[reader]?.name ?? "",
});

/** The copies as one number: a power of 2 for each line that has a copy at its reader. */
export const EACH = 2 ** LINES.length - 1;
export const hasCopy = (copies: number, line: number): boolean => hasBit(copies, 2 ** line);
export const turned = (copies: number, line: number): number =>
  copies + (hasCopy(copies, line) ? -1 : 1) * 2 ** line;
export const countOf = (copies: number): number =>
  LINES.filter((line) => hasCopy(copies, line)).length;

/** The trips along a line in one day. With a copy, each post makes one trip. Without it, each read makes one. */
export function tripsOf({ writer, reader }: Wish, isStored: boolean): number {
  return (isStored ? WRITERS[writer]?.posts : READERS[reader]?.reads) ?? 0;
}
export const tripsWith = (copies: number): number =>
  WISHES.reduce((sum, wish, line) => sum + tripsOf(wish, hasCopy(copies, line)), 0);

/** No way has fewer trips: each line takes the smaller one of its two numbers. */
export const FEWEST = WISHES.reduce(
  (sum, wish) => sum + Math.min(tripsOf(wish, true), tripsOf(wish, false)),
  0,
);
