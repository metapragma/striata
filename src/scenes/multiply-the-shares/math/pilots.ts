/** The 100 pilots of the scene, their two columns, and the swaps between them. The data is our own. */

export interface Value {
  readonly name: string;
  /** How many of the 100 pilots have it. */
  readonly count: number;
}
export const BASES = [
  { name: "Oslo", count: 20 },
  { name: "Lima", count: 30 },
  { name: "Kyiv", count: 50 },
] as const satisfies readonly Value[];
export const LANGUAGES = [
  { name: "Norwegian", count: 20 },
  { name: "Spanish", count: 30 },
  { name: "Ukrainian", count: 50 },
] as const satisfies readonly Value[];
/** All pilots. */
export const ALL = 100;

/** A field of the square: one base and one language, by their places in the two lists. */
export interface Field {
  readonly base: number;
  readonly language: number;
}
export const FIELDS: readonly Field[] = LANGUAGES.flatMap((_, language) =>
  BASES.map((_, base) => ({ base, language })),
);

/** The guess for a field: the two shares, multiplied, of all rows. */
export const guessOf = ({ base, language }: Field): number =>
  ((BASES[base]?.count ?? 0) * (LANGUAGES[language]?.count ?? 0)) / ALL;

/**
 * Two pilots swap their languages. Each one gets the language of their own base. So each base and each
 * language keeps its count. The number is how many swaps there are between two bases.
 */
const PAIRS = [
  { bases: [0, 1], count: 6 },
  { bases: [0, 2], count: 10 },
  { bases: [1, 2], count: 12 },
] as const;

/** All swaps, in order. The three pairs of bases take turns, so all fields change at the same time. */
const SWAPS = PAIRS.flatMap(({ bases, count }) =>
  Array.from({ length: count }, (_, i) => ({ bases, when: i / count })),
).sort((a, b) => a.when - b.when);
export const MOST_SWAPS = SWAPS.length;

export interface Pilot {
  readonly id: number;
  readonly base: number;
  /** The language at the start: it does not depend on the base. */
  readonly before: number;
  /** The number of the swap that gives the pilot another language, from 1 on, and this language. */
  readonly swap: { readonly number: number; readonly after: number } | null;
}

/** The pilots at the start: in each field, there are as many as the guess says. */
export const PILOTS: readonly Pilot[] = FIELDS.flatMap((field) => {
  // The swaps that take a pilot out of this field, in order.
  const leaves = SWAPS.flatMap(({ bases: [a, b] }, i) =>
    (field.base === a && field.language === b) || (field.base === b && field.language === a)
      ? [i + 1]
      : [],
  );
  return Array.from({ length: guessOf(field) }, (_, i) => ({ field, number: leaves[i] }));
}).map(({ field: { base, language }, number }, id) => ({
  id,
  base,
  before: language,
  swap: number === undefined ? null : { number, after: base },
}));

/** The language of a pilot after so many swaps. */
export const languageAfter = ({ before, swap }: Pilot, swaps: number): number =>
  swap !== null && swap.number <= swaps ? swap.after : before;
