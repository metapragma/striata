/** The names, their three numbers, and the row of cells. */
import { hasBit } from "../../../math/bits";

export const CELLS = 16;
const HASHES = 3;

/** The 32-bit FNV-1a hash of a text of simple letters. Then the upper half also changes the lower half. */
function hashOf(text: string): number {
  let hash = 0x811c9dc5;
  for (const letter of text) {
    hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 0x01000193);
  }
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** The numbers of a name, from 1 to 16. The same letters always give the same numbers. */
export const numbersOf = (name: string): readonly number[] =>
  Array.from({ length: HASHES }, (_, i) => (hashOf(`${i + 1}${name}`) % CELLS) + 1).toSorted(
    (a, b) => a - b,
  );

export interface Name {
  readonly name: string;
  readonly numbers: readonly number[];
  /** The bit of this name in a set of names. */
  readonly bit: number;
}

/** All names. In the film, the first seven come into the list in this order. */
export const NAMES: readonly Name[] = [
  "Ada",
  "Bo",
  "Ida",
  "Kai",
  "Mia",
  "Nora",
  "Omar",
  "Otto",
  "Lin",
  "Rosa",
].map((name, i) => ({ name, numbers: numbersOf(name), bit: 2 ** i }));
/** So many names stand over the row, and the others stand below it. */
export const OVER = 7;
/** So many names are in the list when the first questions come. */
export const FIRST = 4;

/** Each set of names is a number from 0 to this one. */
export const ALL_NAMES = 2 ** NAMES.length - 1;
/** The set of the names that are in the list at the end of the film. */
export const FILM_NAMES = 2 ** OVER - 1;

export const isIn = (list: number, { bit }: Name): boolean => hasBit(list, bit);
export const listOf = (list: number): readonly Name[] => NAMES.filter((name) => isIn(list, name));

/** The numbers of the cells that are full when the names of a list have filled them. */
export const fullCells = (names: readonly Name[]): ReadonlySet<number> =>
  new Set(names.flatMap(({ numbers }) => numbers));

/** What the row says about a name: true for "perhaps", and false for "surely not". */
export const perhaps = (full: ReadonlySet<number>, { numbers }: Name): boolean =>
  numbers.every((number) => full.has(number));

/** The names that are not in the list, but the row says "perhaps". */
export const falseAlarms = (list: number): readonly Name[] => {
  const full = fullCells(listOf(list));
  return NAMES.filter((name) => !isIn(list, name) && perhaps(full, name));
};
