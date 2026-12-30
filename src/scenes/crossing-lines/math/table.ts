/** The rows of the file, the two indexes, and the blocks that a question reads. */

export interface Row {
  readonly id: number;
  readonly name: string;
}

/** The names in the order of the ids. Neighbours in the order of the names are never in one block. */
const NAMES = "Eli Ida Cal Kim Ada Hana Bo Lena Finn Jon Dara Gus".split(" ");
export const ROWS: readonly Row[] = NAMES.map((name, i) => ({ id: i + 1, name }));
export const COUNT = ROWS.length;

/** How many rows a block has. */
export const IN_BLOCK = 3;
export const BLOCKS = COUNT / IN_BLOCK;

export const KEYS = ["id", "name"] as const;
export type Key = (typeof KEYS)[number];

/** The places of the rows in `ROWS`, in the order of an index. */
export const INDEXES: Readonly<Record<Key, readonly number[]>> = {
  id: ROWS.map((_, row) => row),
  name: ROWS.map((_, row) => row).sort((a, b) =>
    (ROWS[a]?.name ?? "") < (ROWS[b]?.name ?? "") ? -1 : 1,
  ),
};

/** The orders that the file can have, as the places of the rows in `ROWS`. */
export const FILES: readonly (readonly number[])[] = [
  INDEXES.id,
  INDEXES.name,
  [...INDEXES.name].reverse(),
];
export const FILE_NAMES = ["id", "name", "name, backwards"] as const;

/** The place of a row in the file, from 0. */
export const placeIn = (file: readonly number[], row: number): number => file.indexOf(row);
/** The number of a block, from 1. */
export const blockAt = (place: number): number => Math.floor(place / IN_BLOCK) + 1;

/** The neighbours in an index that a question wants, from 1. `from` is never larger than `to`. */
export interface Range {
  readonly from: number;
  readonly to: number;
}

/** The rows of a question, in the order in which it reads them. */
export function rowsOf(key: Key, { from, to }: Range): readonly number[] {
  return INDEXES[key].slice(from - 1, to);
}

/** The same rows in the order in which they lie in the file. */
export function sortedLike(file: readonly number[], rows: readonly number[]): readonly number[] {
  return [...rows].sort((a, b) => placeIn(file, a) - placeIn(file, b));
}

/** The block of each row, in the order of the reading. */
export function blocksOf(file: readonly number[], rows: readonly number[]): readonly number[] {
  return rows.map((row) => blockAt(placeIn(file, row)));
}

/**
 * How many blocks a question reads. The memory keeps one block, so a row costs a block
 * if the row before it was in another one.
 */
export function readsFor(blocks: readonly number[]): number {
  return blocks.filter((block, i) => block !== blocks[i - 1]).length;
}

/** The range after a click on an entry. */
export function rangeAfter({ from, to }: Range, entry: number): Range {
  if (entry < from) {
    return { from: entry, to };
  }
  if (entry > to) {
    return { from, to: entry };
  }
  // A click on the only entry: all entries. On an end: only this entry is left.
  // In the middle: the nearer end comes to it.
  if (from === to) {
    return { from: 1, to: COUNT };
  }
  if (entry === from || entry === to) {
    return { from: entry, to: entry };
  }
  return entry - from <= to - entry ? { from: entry, to } : { from, to: entry };
}
