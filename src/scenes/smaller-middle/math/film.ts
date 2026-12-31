/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { mixAll, within } from "../../../math/motion";
import { ALL_ROWS, answerOf, ORDERS, TABLE_IDS, type TableId } from "./tables";

/** The short texts below the picture. */
export const NOTES = {
  tables: "An id is a pilot. A code is a flight.",
  stops: "stops: where a flight with this code stops on its way.",
  two: "Most systems join two tables at a time. Which two first?",
  middle: "The middle: rows with a place left for the third table.",
  nothing: "They were made for nothing.",
  three: "Pilot 10 speaks 3 languages, so one row becomes 3.",
  inner: "These are inner joins: a row without a partner is out.",
  tests: "One line is an equal id, the other is an equal code.",
  columns: "speaks has language and id. stops has code and city.",
  product: "This is a product: all pairs of the two tables.",
  work: "Each row in the middle is extra work.",
  guess: "Most guess the sizes first. A small middle often wins.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The order that the person sees first in the last step: the one with the smallest middle. */
export const OWN_ORDER = 1;

/** One number for each row of each table. */
type Lights = Readonly<Record<TableId, readonly number[]>>;

export interface Shot {
  /** The place in `ORDERS` of the order that runs now. */
  readonly order: number;
  /** How bright each line of the bill is, one number for each order. */
  readonly runs: readonly number[];
  /** How far the first join is, then the look into the last table, and then the rows of the answer. */
  readonly first: number;
  readonly last: number;
  readonly closed: number;
  /** How well the lines and the strips show. */
  readonly shows: number;
  readonly lights: Lights;
  /** 0: the flights are away, because the first join does not have them. */
  readonly flights: number;
  /** The one row of the first step: its two lines, and its strip. */
  readonly one: { readonly id: number; readonly code: number; readonly strip: number };
  /** 1: only the first way is bright. */
  readonly way: number;
  readonly counts: { readonly middle: number; readonly answer: number };
  /** The size of the middle and of the answer, for each order that has run already. */
  readonly bill: readonly { readonly middle: number; readonly answer: number }[];
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the picture of the person. It is there at once, and its note comes softly. */
  readonly own: number;
  readonly ownNote: number;
}

const ANSWER = answerOf(ORDERS[0], ALL_ROWS);
/** The rows of the tables that are bright. All rows of a table, or the ones in a list. */
const light = (bright: Partial<Record<TableId, readonly number[]>>): Partial<Shot> => ({
  lights: forAll(TABLE_IDS, (id) => ALL_ROWS[id].map((row) => (bright[id]?.includes(row) ? 1 : 0))),
});
const tables = (...ids: readonly TableId[]) => light(forAll(ids, (id) => ALL_ROWS[id]));
/** The rows that are on one of the first ways of the answer. */
const onWays = (count: number) => {
  const ways = ANSWER.slice(0, count);
  return light(forAll(TABLE_IDS, (id) => ways.map((way) => way[id] ?? -1)));
};
const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const NO_COUNTS = { middle: 0, answer: 0 };
/** These lines of the bill are bright. */
const bright = (...orders: readonly number[]): Partial<Shot> => ({
  runs: ORDERS.map((_, i) => (orders.includes(i) ? 1 : 0)),
});
/** An order starts: nothing is joined yet. */
const start = (order: number): Partial<Shot> => ({
  order,
  ...bright(order),
  first: 0,
  last: 0,
  closed: 0,
  way: 0,
  counts: NO_COUNTS,
});
/** The lines of the bill: so many orders have a middle, and so many have an answer. */
const billOf = (middles: number, answers: number): Shot["bill"] =>
  ORDERS.map((_, i) => ({ middle: i < middles ? 1 : 0, answer: i < answers ? 1 : 0 }));
const withMiddle = (orders: number): Partial<Shot> => ({
  bill: billOf(orders, orders - 1),
  counts: { middle: 1, answer: 0 },
});
const withAnswer = (orders: number): Partial<Shot> => ({
  closed: 1,
  bill: billOf(orders, orders),
  counts: { middle: 0, answer: 1 },
});

const START: Shot = {
  order: 0,
  runs: [1, 0, 0],
  first: 0,
  last: 0,
  closed: 0,
  shows: 1,
  way: 0,
  counts: NO_COUNTS,
  lights: { speaks: [], flies: [], stops: [] },
  ...tables(...TABLE_IDS),
  flights: 1,
  one: { id: 0, code: 0, strip: 0 },
  bill: billOf(0, 0),
  notes: lit(NOTE_IDS, []),
  own: 0,
  ownNote: 0,
};

/** A new order comes when the lines and the strips of the one before are away. */
function between(before: Shot, after: Shot, k: number): Shot {
  const mixed = mixAll(before, after, k);
  if (before.order === after.order && before.own === after.own) {
    return mixed;
  }
  const now = k < 0.5 ? before : after;
  const { order, first, last, closed, way, own } = now;
  const shows = now.shows * (k < 0.5 ? 1 - within(k, 0, 0.5) : within(k, 0.5, 1));
  return { ...mixed, order, first, last, closed, way, own, shows };
}

/** The scene goes to the first shot of a step in a very short time, so a button of a step shows its picture. */
export const FILM = filmOf(
  shotsFrom(START, { notes: START.notes }, [
    ["tables", note("tables")],
    ["danish", light({ speaks: [0] })],
    ["pilot", { ...light({ speaks: [0], flies: [1] }), one: { id: 1, code: 0, strip: 0 } }],
    ["riga", { ...onWays(1), one: { id: 1, code: 1, strip: 0 }, ...note("stops") }],
    ["row", { one: { id: 1, code: 1, strip: 1 }, ...note("stops") }],
    ["all", { ...tables(...TABLE_IDS), one: { id: 0, code: 0, strip: 0 }, ...note("two") }],

    ["a", { ...start(0), ...tables("speaks", "flies") }],
    ["a made", { first: 1, counts: { middle: 1, answer: 0 }, ...note("middle") }],
    ["a size", { ...withMiddle(1), ...note("middle") }],
    ["a last", { last: 1, ...onWays(ANSWER.length), ...note("middle") }],
    ["a lost", note("nothing")],
    ["a closed", withAnswer(1)],
    ["ask", {}],

    ["b", { ...start(1), ...tables("flies", "stops") }],
    ["b made", { first: 1, counts: { middle: 1, answer: 0 } }],
    ["b size", withMiddle(2)],
    ["b last", { last: 1, ...onWays(ANSWER.length) }],
    ["b closed", { ...withAnswer(2), ...note("three") }],

    ["why", note("inner")],
    ["way", { way: 1, ...onWays(1) }],
    ["both", note("tests")],
    ["ways", { way: 0, ...onWays(ANSWER.length), ...note("tests") }],

    ["c", { ...start(2), ...tables("speaks", "stops") }],
    ["c apart", { flights: 0, ...note("columns") }],
    ["c made", { first: 1, counts: { middle: 1, answer: 0 }, ...note("columns") }],
    ["c size", { ...withMiddle(3), ...note("product") }],
    ["c last", { flights: 1, last: 1, ...onWays(ANSWER.length), ...note("product") }],
    ["c closed", withAnswer(3)],
    ["choose", { ...bright(0, 1, 2), ...note("work") }],
    ["guess", { ...bright(OWN_ORDER), ...note("guess") }],

    [
      "try",
      {
        ...start(OWN_ORDER),
        ...tables(...TABLE_IDS),
        counts: { middle: 1, answer: 0 },
        own: 1,
        ownNote: 1,
      },
    ],
  ]),
  between,
);
