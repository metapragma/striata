/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment of rest. The timeline
 * goes from shot to shot. A round of the search has five parts: look up, copy, compare,
 * drop, and close the gap.
 */
import { filmOf, forAll } from "../../../math/film";
import { BACK, type City, type Find, FLIGHTS, MOST, type Search, searchFrom } from "./reach";

export const ALL = FLIGHTS.map((_, i) => i);
const BEFORE = ALL.filter((flight) => flight !== BACK);

const PARTS = ["look up", "copy", "compare", "drop", "close"] as const;
type PartOfRound = (typeof PARTS)[number];

/** A city that a round finds, in the picture. */
export interface Found {
  /** How far the line from the last city to the flight has come, and how well it shows. */
  readonly line: number;
  readonly shows: number;
  /** 0: the copy is at its flight. 1: it is at its place in the list. */
  readonly way: number;
  readonly there: number;
  readonly place: number;
  readonly light: number;
  /** How far the line to the equal city in the list has come. */
  readonly equal: number;
}

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  readonly found: Readonly<Record<number, Found>>;
  readonly flights: Readonly<Record<number, { readonly there: number; readonly light: number }>>;
  /** 1: the start is there. */
  readonly start: number;
  /** 1: the rows of the list are low, so many of them have room. */
  readonly dense: number;
  /** 1: the number of the round is in the row, as a part of it. 0: it stands beside the row. */
  readonly inside: number;
  /** 1: the result has its number. */
  readonly answer: number;
}

const NOWHERE: Found = {
  line: 0,
  shows: 0,
  way: 0,
  there: 0,
  place: 0,
  light: 1,
  equal: 0,
};

/** A moment of rest, in the words of the idea. */
interface Moment {
  readonly search: Search;
  /** The flights that are in the table. */
  readonly flights: readonly number[];
  readonly round: number;
  readonly part: PartOfRound;
  readonly start?: boolean;
  /** The scene talks only about these flights, or only about these cities in the list. */
  readonly only?: { readonly flights: readonly number[]; readonly finds: readonly number[] };
  readonly dense?: boolean;
  readonly inside?: boolean;
  readonly answer?: boolean;
  /** The lines of all rounds are there. */
  readonly lines?: boolean;
}

/** How many cities stay in the list before this one. */
const placeOf = ({ finds }: Search, { number, round }: Find, counts: (find: Find) => boolean) =>
  finds.filter((find) => find.number < number && (find.round < round ? find.stays : counts(find)))
    .length;

export function shotFor(
  {
    search,
    flights,
    round,
    part,
    start = true,
    only,
    dense = false,
    inside = false,
    answer = false,
    lines = false,
  }: Moment,
  numbers: readonly number[],
): Shot {
  const done = PARTS.indexOf(part);
  const isPast = (step: PartOfRound): boolean => done >= PARTS.indexOf(step);
  const { finds } = search;
  /** While a round looks up, the cities of the last round are bright. Then its own cities are. */
  const speaks = isPast("copy") ? round : round - 1;
  const compared = finds.filter((find) => find.round === round && find.equal !== null);
  const isLit = (find: Find): boolean => {
    if (only !== undefined) {
      return only.finds.includes(find.number);
    }
    if (part === "compare" && compared.length > 0) {
      return compared.some(({ number, equal }) => [number, equal].includes(find.number));
    }
    return find.round === speaks && (find.stays || !isPast("drop"));
  };
  const foundOf = (number: number): Found => {
    const find = finds[number];
    if (find === undefined || find.round > round) {
      return NOWHERE;
    }
    const isNow = find.round === round;
    const isDropped = !find.stays && (!isNow || isPast("drop"));
    return {
      line: 1,
      shows: isNow || lines ? 1 : 0,
      way: !isNow || isPast("copy") ? 1 : 0,
      there: !isDropped && (!isNow || isPast("copy")) ? 1 : 0,
      place: placeOf(search, find, (other) => other.stays || (isNow && !isPast("close"))),
      light: isLit(find) ? 1 : 0,
      equal: isNow && find.equal !== null && part === "compare" ? 1 : 0,
    };
  };
  const used = finds.filter((find) => find.round === round).map(({ flight }) => flight);
  const lit = only?.flights ?? (round === 0 ? flights : used);
  return {
    found: forAll(numbers, foundOf),
    flights: forAll(ALL, (flight) => ({
      there: flights.includes(flight) ? 1 : 0,
      light: lit.includes(flight) ? 1 : 0,
    })),
    start: start ? 1 : 0,
    dense: dense ? 1 : 0,
    inside: inside ? 1 : 0,
    answer: answer ? 1 : 0,
  };
}

/** All that a search has found, when it is over. */
const resultOf = (
  search: Search,
  flights: readonly number[],
  more: Partial<Moment> = {},
): Moment => ({
  search,
  flights,
  round: search.rounds ?? MOST,
  part: "close",
  only: {
    flights: search.finds.map(({ flight }) => flight),
    finds: search.finds.filter(({ stays }) => stays).map(({ number }) => number),
  },
  answer: true,
  lines: true,
  ...more,
});

const START = "Oslo" as const satisfies City;
const PLAIN = searchFrom(START, BEFORE, false);
/** The same finds as before, and one more: the ring comes back to Lima. */
const RING = searchFrom(START, ALL, false);
const COPIES = searchFrom(START, ALL, true);
const NUMBERS = COPIES.finds.map(({ number }) => number);
const nothing = { flights: [], finds: [] };

const plain = (round: number, part: PartOfRound, more: Partial<Moment> = {}): Moment => ({
  search: PLAIN,
  flights: BEFORE,
  round,
  part,
  ...more,
});
const ring = (round: number, part: PartOfRound, more: Partial<Moment> = {}): Moment => ({
  search: RING,
  flights: ALL,
  round,
  part,
  ...more,
});
/** The flights of the ring: Lima, Rome, Cairo, Lima. */
const CIRCLE = ALL.filter((i) => ["Lima", "Rome", "Cairo"].includes(FLIGHTS[i]?.from ?? "")).filter(
  (i) => ["Lima", "Rome", "Cairo"].includes(FLIGHTS[i]?.to ?? ""),
);

const MOMENTS: readonly (readonly [name: string, moment: Moment])[] = [
  ["table", plain(0, "close", { start: false })],
  ["start", plain(0, "close", { only: nothing })],
  ["look 1", plain(1, "look up")],
  ["copy 1", plain(1, "copy")],
  ["look 2", plain(2, "look up")],
  ["copy 2", plain(2, "copy")],
  ["compare 2", plain(2, "compare")],
  ["drop 2", plain(2, "drop")],
  ["close 2", plain(2, "close")],
  ["look 3", plain(3, "look up")],
  ["copy 3", plain(3, "copy")],
  ["look 4", plain(4, "look up")],
  ["result", resultOf(PLAIN, BEFORE)],
  ["not found", { ...resultOf(PLAIN, BEFORE), only: { flights: [6], finds: [] } }],
  ["result again", resultOf(PLAIN, BEFORE)],
  ["back", ring(3, "close", { only: { flights: [BACK], finds: [] } })],
  ["ring", ring(3, "close", { only: { flights: CIRCLE, finds: [] } })],
  ["ring, look 4", ring(4, "look up")],
  ["ring, copy 4", ring(4, "copy")],
  ["ring, compare 4", ring(4, "compare")],
  ["ring, drop 4", ring(4, "drop")],
  ["ring, over", resultOf(RING, ALL, { answer: false })],
];

/** The list goes away. Nothing moves back. */
const cleared = (shot: Shot): Shot => ({
  ...shot,
  found: forAll(NUMBERS, (number) => ({ ...(shot.found[number] ?? NOWHERE), there: 0, shows: 0 })),
});
const copies = (round: number, part: PartOfRound, more: Partial<Moment> = {}): Shot =>
  shotFor({ search: COPIES, flights: ALL, round, part, dense: true, ...more }, NUMBERS);
const LIMAS = COPIES.finds.filter(({ city }) => city === "Lima").map(({ number }) => number);
const ROUNDS = Array.from({ length: MOST }, (_, i) => i + 1);

/** What the person has now. */
export interface Own {
  readonly start: City;
  /** The flight that is away, or `null`. */
  readonly gone: number | null;
  readonly keeps: boolean;
}
export const OWN: Own = { start: START, gone: null, keeps: true };
export const searchOf = ({ start, gone, keeps }: Own): Search =>
  searchFrom(
    start,
    ALL.filter((flight) => flight !== gone),
    keeps,
  );
export const ownShot = (own: Own): Shot => {
  const search = searchOf(own);
  return shotFor(
    resultOf(search, ALL, { dense: own.keeps }),
    search.finds.map(({ number }) => number),
  );
};

/** Only the first row of each city stays. `closed`: no empty place is between them. */
const FIRSTS = COPIES.finds.filter(({ equal }) => equal === null).map(({ number }) => number);
const firstsOf = (shot: Shot, closed: boolean): Shot => ({
  ...shot,
  dense: closed ? 0 : shot.dense,
  found: forAll(NUMBERS, (number) => {
    const found = shot.found[number] ?? NOWHERE;
    const isFirst = FIRSTS.includes(number);
    return {
      ...found,
      shows: 0,
      there: isFirst ? 1 : 0,
      place: closed ? FIRSTS.filter((other) => other < number).length : found.place,
    };
  }),
});

const every = { flights: [], finds: NUMBERS };
const limas = { flights: [], finds: LIMAS };

export const FILM = filmOf<Shot>([
  ...MOMENTS.map(([name, moment]) => [name, shotFor(moment, NUMBERS)] as const),
  ["clear", cleared(shotFor(resultOf(RING, ALL, { answer: false }), NUMBERS))] as const,
  ["copies, start", copies(0, "close", { only: nothing })] as const,
  ...ROUNDS.flatMap((round) => [
    [`copies, look ${round}`, copies(round, "look up")] as const,
    [`copies, round ${round}`, copies(round, "copy")] as const,
  ]),
  ["three times Lima", copies(MOST, "copy", { only: limas })] as const,
  ["copies, all", copies(MOST, "copy", { only: every })] as const,
  ["round in the row", copies(MOST, "copy", { only: every, inside: true })] as const,
  ["Lima 1, Lima 4", copies(MOST, "copy", { only: limas, inside: true })] as const,
  ["names only", copies(MOST, "copy", { only: every })] as const,
  ["names, drop", firstsOf(copies(MOST, "copy", { only: every }), false)] as const,
  ["names, close", firstsOf(copies(MOST, "copy", { only: every }), true)] as const,
  ["names, open", firstsOf(copies(MOST, "copy", { only: every }), false)] as const,
  ["own", ownShot(OWN)] as const,
]);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

const CLEAR = shotOf("clear");
/** The search that a shot shows. While one list goes and the other one comes, nothing is in the picture. */
export const searchAt = (shot: number): Search => (shot > CLEAR ? COPIES : RING);
