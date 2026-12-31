/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmWith, forAll, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, smoother } from "../../../math/motion";
import { ALL, cupsAt, FIRST, NUMBERS, namesOf, PLACES, partsOf, placeOf, placesWith } from "./cube";

/** The total that the film explains: tea, hot and cold, both days. */
export const TEA = placeOf([ALL[0], 0, ALL[2]]);
/** The cup that somebody buys: hot tea on Monday. */
export const CUP = placeOf([0, 0, 0]);
const TOTAL = placeOf(ALL);

/** The short texts below the picture. */
export const NOTES = {
  start: "3 drinks, hot or cold, on 2 days: 12 numbers.",
  heats: "Tea on Monday: 3 + 1 = 4 cups.",
  drinks: "27 cups on Monday: 4 + 14 + 9, and also 12 + 15.",
  days: "Each new number is Monday plus Tuesday.",
  whole: "In SQL, “group by cube” does this, with null for “all”.",
  one: "Tea, all, all: 3 + 1 + 2 + 1 = 7 cups.",
  ask: "Somebody buys one more hot tea on Monday.",
  said: "Tea or all, hot or all, Monday or all: 2 choices each.",
  add: "They give 8 × 48 = 384, but the shop sold 48 cups.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The large numbers of the film, with their words. */
export const TOTALS = {
  whole: [NUMBERS.length, "places"],
  one: [cupsAt(TEA), "cups"],
  said: [placesWith(CUP).length, "numbers"],
  add: [cupsAt(TOTAL), "cups sold"],
} as const satisfies Record<string, readonly [number, string]>;
export type TotalId = keyof typeof TOTALS;
export const TOTAL_IDS = Object.keys(TOTALS) as readonly TotalId[];

export interface Shot {
  /**
   * How far the sums are on their way: into the new column, into the new row, and into the new sheet.
   * These three run evenly. Each number on its way has its own soft start and its own soft end.
   */
  readonly heats: number;
  readonly drinks: number;
  readonly days: number;
  /** The bright places. */
  readonly bright: Readonly<Record<number, number>>;
  /** The bright names, by their keys. */
  readonly names: Readonly<Record<string, number>>;
  readonly totals: Readonly<Record<TotalId, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** The note about the choice of the person. */
  readonly tells: number;
  /** From 0, the picture of the film, to 1, the picture of the person. */
  readonly own: number;
}

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const total = (id: TotalId): Partial<Shot> => ({ totals: lit(TOTAL_IDS, [id]) });

/** The names of all places, each one time. */
const NAMES = [...new Set(PLACES.flatMap(namesOf))];
/** When all numbers are bright, no address is shown, and the names of the days are the heads. */
const HEADS = NAMES.filter((name) => name.startsWith("day"));

/** All numbers, and no address. */
const ALL_OF_THEM = {
  bright: forAll(NUMBERS, () => 1),
  names: lit(NAMES, HEADS),
} satisfies Partial<Shot>;
/** These numbers, and the names of some of their addresses. */
const named = (some: readonly number[], addresses: readonly number[]) => ({
  bright: lit(NUMBERS, some),
  names: lit(
    NAMES,
    addresses.flatMap((place) => namesOf(PLACES[place] ?? ALL)),
  ),
});
/** The picture of a choice: a sum with its parts and its own names, or a first number with all its places and their names. */
export function pictureFor(place: number): Pick<Shot, "bright" | "names"> {
  const places = placesWith(place);
  return FIRST.includes(place) ? named(places, places) : named([place, ...partsOf(place)], [place]);
}

const ONCE = { notes: lit(NOTE_IDS, []), totals: lit(TOTAL_IDS, []) } satisfies Partial<Shot>;
const START = {
  heats: 0,
  drinks: 0,
  days: 0,
  ...ALL_OF_THEM,
  tells: 0,
  own: 0,
  ...ONCE,
} as Shot;

/** All shots, in order. */
export const FILM = filmWith(
  shotsFrom(START, ONCE, [
    ["start", { ...note("start") }],
    ["heats", { heats: 1, ...note("heats") }],
    ["drinks", { drinks: 1, ...note("drinks") }],
    ["days", { days: 1, ...note("days") }],
    ["whole", { ...total("whole"), ...note("whole") }],

    ["one", { ...pictureFor(TEA), ...total("one"), ...note("one") }],

    ["ask", { ...named([CUP], [CUP]), ...note("ask") }],
    ["said", { ...pictureFor(CUP), ...total("said"), ...note("said") }],
    ["add", { ...ALL_OF_THEM, ...total("add"), ...note("add") }],

    ["back", { ...pictureFor(TEA), ...total("one"), tells: 1 }],
    ["try", { own: 1, ...total("one") }],
  ]),
  (before, after, k): Shot => ({
    ...mixAll(before, after, smoother(k)),
    heats: mix(before.heats, after.heats, k),
    drinks: mix(before.drinks, after.drinks, k),
    days: mix(before.days, after.days, k),
  }),
);
