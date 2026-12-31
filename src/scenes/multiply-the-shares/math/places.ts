/**
 * Where the pilots stand in the square. Its side is 10 units long, and one unit is the place of one
 * pilot at the start. A field is as wide as the share of its base, and as high as the share of its
 * language. So its area is the guess.
 */
import { BASES, FIELDS, type Field, LANGUAGES, PILOTS, type Value } from "./pilots";

/** A place in the square, from its upper left corner, in units. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}
/** A part of the square, from its upper left corner. */
export interface Part extends Spot {
  readonly width: number;
  readonly height: number;
}

/** Where a value starts at the side of the square, and how long it is there. */
export const sideOf = (
  values: readonly Value[],
  i: number,
): readonly [from: number, length: number] => [
  values.slice(0, i).reduce((sum, { count }) => sum + count, 0) / 10,
  (values[i]?.count ?? 0) / 10,
];
export const partOf = ({ base, language }: Field): Part => {
  const [[x, width], [y, height]] = [sideOf(BASES, base), sideOf(LANGUAGES, language)];
  return { x, y, width, height };
};

const GOLDEN = 0.618;
/** The same things in a mixed order: two neighbours in the list are far from each other in the new one. */
const mixed = <Item>(list: readonly Item[]): readonly Item[] =>
  list
    .map((item, i) => ({ item, order: (i * GOLDEN) % 1 }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);

/** From the middle of a unit to the places around it. Together they are the five points of a die. */
const ASIDE = 0.27;
const AROUND = [
  { x: ASIDE, y: ASIDE },
  { x: -ASIDE, y: -ASIDE },
  { x: ASIDE, y: -ASIDE },
  { x: -ASIDE, y: ASIDE },
] as const satisfies readonly Spot[];

/**
 * The places of each field. At the start, a pilot stands in the middle of each unit. The ones who come
 * later stand around the middles. Both lists are mixed, so nobody leaves or fills a field line by line.
 */
const SPOTS = FIELDS.map((field) => {
  const { x, y, width, height } = partOf(field);
  const middles = Array.from({ length: width * height }, (_, i) => ({
    x: x + (i % width) + 0.5,
    y: y + Math.floor(i / width) + 0.5,
  }));
  const around = middles.flatMap((middle) =>
    AROUND.map((aside) => ({ x: middle.x + aside.x, y: middle.y + aside.y })),
  );
  return { middles: mixed(middles), around: mixed(around) };
});
const spotsOf = (base: number, language: number) => SPOTS[language * BASES.length + base];

export const NOWHERE = { from: { x: 0, y: 0 }, to: { x: 0, y: 0 } } as const;
/** The two places of each pilot: before the swap and after it. */
export const PLACES: readonly { readonly from: Spot; readonly to: Spot }[] = PILOTS.map((pilot) => {
  const { base, before, swap } = pilot;
  const first = PILOTS.filter((one) => one.base === base && one.before === before).indexOf(pilot);
  const from = spotsOf(base, before)?.middles[first];
  if (from === undefined) {
    throw new Error(`Pilot ${pilot.id} has no place in the square.`);
  }
  if (swap === null) {
    return { from, to: from };
  }
  // So many pilots of this base have come to the new field before.
  const later = PILOTS.filter(
    (one) => one.base === base && one.swap !== null && one.swap.number < swap.number,
  ).length;
  const to = spotsOf(base, swap.after)?.around[later];
  if (to === undefined) {
    throw new Error(`Pilot ${pilot.id} has no place after the swap.`);
  }
  return { from, to };
});
