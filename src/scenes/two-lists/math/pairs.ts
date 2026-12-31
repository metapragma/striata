/**
 * One pilot with two lists: languages and planes. A row has one of each. If the two lists are independent, each
 * language must stand with each plane. A cut gives two lists, and a join of them gives each language with each
 * plane again, also a pair that no row had.
 */
import { hasBit } from "../../../math/bits";

export const PILOT = "Ada";
export const LANGUAGES: readonly string[] = ["English", "Polish", "Danish"];
export const PLANES: readonly string[] = ["A320", "B737", "ATR"];

/** A language and a plane: their places in the two lists. */
export interface Pair {
  readonly language: number;
  readonly plane: number;
}
/** The places of all values in the two lists. */
export const ALL_LANGUAGES: readonly number[] = LANGUAGES.map((_, i) => i);
export const ALL_PLANES: readonly number[] = PLANES.map((_, i) => i);
/** All pairs, plane after plane. */
export const PAIRS: readonly Pair[] = ALL_PLANES.flatMap((plane) =>
  ALL_LANGUAGES.map((language) => ({ language, plane })),
);
export const NUMBERS: readonly number[] = PAIRS.map((_, number) => number);
export const pairOf = (number: number): Pair => {
  const pair = PAIRS[number];
  if (pair === undefined) {
    throw new Error(`There is no pair ${number}.`);
  }
  return pair;
};
/** The pairs of these two lists: each language with each plane. */
export const eachWithEach = (
  languages: readonly number[],
  planes: readonly number[],
): readonly number[] =>
  NUMBERS.filter((number) => {
    const { language, plane } = pairOf(number);
    return languages.includes(language) && planes.includes(plane);
  });

/** What is left of the rows after a cut: a list of languages and a list of planes, each value one time. */
export interface Lists {
  readonly languages: readonly number[];
  readonly planes: readonly number[];
}
export const cutOf = (rows: readonly number[]): Lists => {
  const pairs = rows.map(pairOf);
  return {
    languages: ALL_LANGUAGES.filter((i) => pairs.some((pair) => pair.language === i)),
    planes: ALL_PLANES.filter((i) => pairs.some((pair) => pair.plane === i)),
  };
};
/** The rows that a join of the two lists adds: nobody wrote them. */
export const falseRows = (rows: readonly number[]): readonly number[] => {
  const { languages, planes } = cutOf(rows);
  return eachWithEach(languages, planes).filter((number) => !rows.includes(number));
};

/**
 * The lessons of Ada. For each plane, Ada chose one language, and another pilot can choose another one. So the
 * pilot and the plane together decide the language, and a pair is a fact of its own.
 */
export const LESSONS: readonly number[] = NUMBERS.filter(
  (number) => pairOf(number).language === pairOf(number).plane,
);

/** The rows that a number names: each of its binary digits is one row. */
export const rowsIn = (mask: number): readonly number[] =>
  NUMBERS.filter((number) => hasBit(mask, 2 ** number));
export const maskOf = (rows: readonly number[]): number =>
  rows.reduce((mask, number) => mask + 2 ** number, 0);
/** The number of all rows together. */
export const ALL_ROWS = 2 ** PAIRS.length - 1;
