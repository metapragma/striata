/** The cups that a shop sold, and the sums of them in each direction. The data is our own. */

/** The names in each direction. The last place of each one is for "all". */
export const DRINKS = ["tea", "coffee", "milk"] as const;
export const HEATS = ["hot", "cold"] as const;
export const DAYS = ["Monday", "Tuesday"] as const;

/** The cups: a sheet for each day, in it a row for each drink, in the row hot and cold. */
const CUPS: readonly (readonly (readonly number[])[])[] = [
  [
    [3, 1],
    [5, 9],
    [4, 5],
  ],
  [
    [2, 1],
    [8, 2],
    [6, 2],
  ],
];

/** An address: a day, a drink, and hot or cold, each as a number from 0 on. The last number is "all". */
export type Address = readonly [day: number, drink: number, heat: number];
export const ALL: Address = [DAYS.length, DRINKS.length, HEATS.length];
/** How many places each direction has, with "all". */
export const SIDES: Address = [ALL[0] + 1, ALL[1] + 1, ALL[2] + 1];

/** All places in order: the sheets, in each sheet the rows, in each row the columns. */
export const PLACES: readonly Address[] = Array.from({ length: SIDES[0] }, (_, day) =>
  Array.from({ length: SIDES[1] }, (_, drink) =>
    Array.from({ length: SIDES[2] }, (_, heat): Address => [day, drink, heat]),
  ),
).flat(2);
export const NUMBERS: readonly number[] = PLACES.map((_, place) => place);

/**
 * The direction in which a place adds: the first one that says "all". So the new column comes first, then
 * the new row, then the new sheet. -1: no direction says "all", and the place has a first number.
 */
export const sideOf = (address: Address): number =>
  address.findIndex((one, side) => one === ALL[side]);
/** The places of the first numbers. */
export const FIRST = NUMBERS.filter((place) => sideOf(PLACES[place] ?? ALL) < 0);

/** True if the number at `inner` is a part of the number at `outer`: in each direction the same name, or "all". */
const isPart = (inner: Address, outer: Address): boolean =>
  outer.every((one, side) => one === inner[side] || one === ALL[side]);

/** The first numbers that a place adds. A first number has only itself. */
export const partsOf = (place: number): readonly number[] =>
  FIRST.filter((one) => isPart(PLACES[one] ?? ALL, PLACES[place] ?? ALL));
/** The places that have this number in their sum, and the place itself. */
export const placesWith = (place: number): readonly number[] =>
  NUMBERS.filter((one) => isPart(PLACES[place] ?? ALL, PLACES[one] ?? ALL));

const firstAt = (place: number): number => {
  const [day, drink, heat] = PLACES[place] ?? ALL;
  return CUPS[day]?.[drink]?.[heat] ?? 0;
};
export const sumOf = (some: readonly number[]): number =>
  some.reduce((sum, place) => sum + firstAt(place), 0);
/** The number at a place. */
export const cupsAt = (place: number): number => sumOf(partsOf(place));

/** The word for so many cups. */
export const cupWord = (count: number): string => (count === 1 ? "cup" : "cups");

export const placeOf = ([day, drink, heat]: Address): number =>
  (day * SIDES[1] + drink) * SIDES[2] + heat;

/** The keys of the three names of a place: its sheet, its row, and its column in this sheet. */
export const namesOf = ([day, drink, heat]: Address): readonly string[] => [
  `day ${day}`,
  `row ${drink}`,
  `column ${day} ${heat}`,
];

/** The address in words, for example "tea, all, Monday". */
export function wordsOf(place: number): string {
  const [day, drink, heat] = PLACES[place] ?? ALL;
  return [DRINKS[drink], HEATS[heat], DAYS[day]].map((name) => name ?? "all").join(", ");
}
