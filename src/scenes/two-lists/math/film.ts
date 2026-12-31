/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment of rest. A pair keeps its
 * number: it is a row of the table, a place in the box, or on its way to the two lists. The timeline goes from
 * shot to shot.
 */
import { filmOf, forAll } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import type { Half } from "./form";
import {
  ALL_LANGUAGES,
  ALL_PLANES,
  cutOf,
  eachWithEach,
  falseRows,
  LESSONS,
  NUMBERS,
  pairOf,
} from "./pairs";

/** A row of the table, or its place in the box. */
export interface Pair {
  readonly there: number;
  /** 1: only the empty place with its two words is there. A join would add this row. */
  readonly missing: number;
  /** 1: the box has a place here, with a row on it or without one. */
  readonly open: number;
  /** 0: the row has no language yet. */
  readonly known: number;
  /** The light of its two halves. */
  readonly language: number;
  readonly plane: number;
  /** Its place in the table. */
  readonly row: number;
}
/** A name at the edge of the box, or in its list. */
export interface Name {
  readonly there: number;
  readonly light: number;
}
/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  readonly pairs: Readonly<Record<number, Pair>>;
  readonly names: Readonly<Record<Half, Readonly<Record<number, Name>>>>;
  /** 0: the rows are in the table. 1: they are in the box. */
  readonly box: number;
  /** 1: the halves of all pairs are at the edges of the box. */
  readonly out: number;
  /** 1: the names at the edges are two tables. */
  readonly lists: number;
  /** 1: the large number shows. */
  readonly answer: number;
  readonly number: number;
  /** 1: the number counts the false rows, and not all rows. */
  readonly onlyFalse: number;
}

/** The parts that are bright. */
interface Bright {
  readonly languages: readonly number[];
  readonly planes: readonly number[];
  /** The pairs of which the language is bright, and the pairs of which the plane is bright. */
  readonly spoken: readonly number[];
  readonly flown: readonly number[];
}
/** A moment of rest, in the words of the idea. */
interface Moment {
  readonly rows: readonly number[];
  readonly at?: "table" | "box" | "edges" | "lists";
  /** This row has no language yet. */
  readonly loose?: number;
  readonly missing?: readonly number[];
  readonly languages?: readonly number[];
  readonly planes?: readonly number[];
  /** Without this, all parts are bright. */
  readonly bright?: Partial<Bright>;
  readonly answer?: boolean;
  /** The number counts the false rows. Without this, it counts all rows. */
  readonly onlyFalse?: boolean;
}

const NOTHING: Bright = { languages: [], planes: [], spoken: [], flown: [] };
const ALL: Bright = {
  languages: ALL_LANGUAGES,
  planes: ALL_PLANES,
  spoken: NUMBERS,
  flown: NUMBERS,
};
const is = (value: boolean): number => (value ? 1 : 0);

function shotFor({
  rows,
  at = "box",
  loose,
  missing = [],
  languages = cutOf(rows).languages,
  planes = cutOf(rows).planes,
  bright,
  answer = false,
  onlyFalse = false,
}: Moment): Shot {
  const lights = bright === undefined ? ALL : { ...NOTHING, ...bright };
  const isBox = at !== "table";
  const places = isBox ? eachWithEach(languages, planes) : [];
  const names = (
    all: readonly number[],
    there: readonly number[],
    bright: readonly number[],
  ): Readonly<Record<number, Name>> =>
    forAll(all, (i) => ({ there: is(isBox && there.includes(i)), light: is(bright.includes(i)) }));
  return {
    pairs: forAll(NUMBERS, (i) => ({
      there: is(rows.includes(i) || missing.includes(i)),
      missing: is(missing.includes(i)),
      open: is(at === "box" && places.includes(i)),
      known: is(i !== loose),
      language: is(lights.spoken.includes(i)),
      plane: is(lights.flown.includes(i)),
      row: rows.filter((other) => other < i).length,
    })),
    names: {
      language: names(ALL_LANGUAGES, languages, lights.languages),
      plane: names(ALL_PLANES, planes, lights.planes),
    },
    box: is(isBox),
    out: is(at === "edges" || at === "lists"),
    lists: is(at === "lists"),
    answer: is(answer),
    number: onlyFalse
      ? missing.length
      : at === "lists"
        ? languages.length + planes.length
        : rows.length,
    onlyFalse: is(onlyFalse),
  };
}

/** The places of the values in the two lists. */
const [ENGLISH, POLISH, DANISH] = [0, 1, 2] as const;
const [A320, B737, ATR] = [0, 1, 2] as const;
const numberOf = (language: number, plane: number): number =>
  NUMBERS.findIndex((i) => pairOf(i).language === language && pairOf(i).plane === plane);
const both = (pairs: readonly number[]) => ({ spoken: pairs, flown: pairs });

const ONE = eachWithEach([ENGLISH, POLISH], [A320]);
const OLD = numberOf(POLISH, A320);
const NEW = numberOf(ENGLISH, B737);
const SECOND = numberOf(POLISH, B737);
const THREE = [...ONE, NEW];
const FOUR = [...THREE, SECOND];
const SIX = eachWithEach(ALL_LANGUAGES, [A320, B737]);
const WITH_DANISH = eachWithEach([DANISH], [A320, B737]);
const WITH_ATR = eachWithEach(ALL_LANGUAGES, [ATR]);
const inTable = (rows: readonly number[], bright?: Partial<Bright>): Moment => ({
  rows,
  at: "table",
  ...(bright === undefined ? {} : { bright }),
});
const [four, six, nine] = [
  { rows: FOUR, answer: true },
  { rows: SIX, answer: true },
  { rows: NUMBERS, answer: true },
];
const FALSE = falseRows(LESSONS);
const lessons = {
  rows: LESSONS,
  languages: ALL_LANGUAGES,
  planes: ALL_PLANES,
};
const LESSON = numberOf(ENGLISH, A320);

const MOMENTS: readonly (readonly [name: string, moment: Moment])[] = [
  ["the plane", inTable(ONE, { flown: ONE })],
  ["the languages", inTable(ONE, { spoken: ONE })],
  ["two rows", inTable(ONE)],
  ["the new plane", { ...inTable(THREE, both([NEW])), loose: NEW }],
  ["only English", inTable(THREE, both([NEW]))],
  ["Polish with one plane", inTable(THREE, both([OLD]))],
  ["Polish without a plane", inTable(THREE, { spoken: [OLD], flown: [NEW] })],
  ["Polish, too", inTable(FOUR, both([SECOND]))],
  ["two new rows", inTable(FOUR, both([NEW, SECOND]))],
  ["four rows", inTable(FOUR)],

  ["box", { ...four, answer: false }],
  ["four", four],
  ["Danish", { ...four, languages: ALL_LANGUAGES, bright: { languages: [DANISH] } }],
  ["six", { ...six, bright: { languages: [DANISH], ...both(WITH_DANISH) } }],
  ["ATR", { ...six, planes: ALL_PLANES, bright: { planes: [ATR] } }],
  ["nine", { ...nine, bright: { planes: [ATR], ...both(WITH_ATR) } }],
  ["full", nine],

  ["edges", { ...nine, at: "edges", answer: false }],
  ["lists", { ...nine, at: "lists", answer: false }],
  ["lists, counted", { ...nine, at: "lists" }],
  ["ATR, one row", { ...nine, at: "lists", bright: { planes: [ATR] } }],
  ["two tables", { ...nine, at: "lists" }],
  ["edges again", { ...nine, at: "edges", answer: false }],
  ["joined", { ...nine, answer: false }],
  ["joined, counted", nine],

  ["lessons", lessons],
  [
    "one lesson",
    { ...lessons, bright: { languages: [ENGLISH], planes: [A320], ...both([LESSON]) } },
  ],
  ["lessons, cut", { ...lessons, at: "edges" }],
  ["lessons, joined", { ...lessons, rows: NUMBERS, onlyFalse: true }],
  ["false rows", { ...lessons, missing: FALSE, onlyFalse: true, answer: true }],
];

/** What the person has now: the rows, and the lists that a cut makes from them. */
export const ownShot = (rows: readonly number[]): Shot => {
  const { languages, planes } = cutOf(rows);
  const missing = falseRows(rows);
  return shotFor({
    rows,
    missing,
    languages: ALL_LANGUAGES,
    planes: ALL_PLANES,
    bright: { languages, planes, spoken: rows, flown: rows },
    onlyFalse: true,
    answer: true,
  });
};

/** The rows come together, so the number goes to the new one in one step. */
export const FILM = filmOf<Shot>(
  [
    ...MOMENTS.map(([name, moment]) => [name, shotFor(moment)] as const),
    ["own", ownShot(LESSONS)] as const,
  ],
  (before, after, k) => ({
    ...mixAll(before, after, k),
    number: (k < 0.5 ? before : after).number,
  }),
);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
