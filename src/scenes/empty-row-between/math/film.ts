/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, within } from "../../../math/motion";
import { CONDITIONS, isIn, type Result, resultOf, rowsIn, SLOTS } from "./join";

/** The short texts below the picture. */
export const NOTES = {
  chen: "Chen has no flight.",
  wish: "A pilot without a Monday flight must be in the list too.",
  pairs: "Six flights give six pairs. Chen has none.",
  add: "Chen has no pair. The empty cells are null.",
  monday: "“Where” comes last. It tests the finished rows.",
  unknown: "“Where” keeps only the rows with a yes.",
  others: "Dara and Eli went too. They fly on other days.",
  first: "Here it helps to make the pairs.",
  pass: "The other four flights are not on Monday.",
  three: "Chen, Dara and Eli have no Monday pair.",
  after: "“Where” is empty now, so each row stays.",
  order: "“On” is before it. “Where” is after it.",
  meaning: "A database can use another order. The result is the same.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export const STATIONS = ["on", "left", "where"] as const;
export type StationId = (typeof STATIONS)[number];

/** The rows of the picture. Each list has one number for each place of a row. */
export interface Rows {
  /** How well the half of the pilot shows, the half of the flight, and the empty half. */
  readonly pilots: readonly number[];
  readonly flights: readonly number[];
  readonly blanks: readonly number[];
  /** 0: the flight stands apart. 1: it is beside its pilot. */
  readonly joined: readonly number[];
  /** The place of the row: 0 is the first one. */
  readonly places: readonly number[];
  readonly light: readonly number[];
}

export interface Shot extends Rows {
  /** The line around the empty halves. */
  readonly mark: number;
  /** The words of the stations, and the one that works now. */
  readonly stations: number;
  readonly works: Readonly<Record<StationId, number>>;
  /** The condition: how well it shows, and its place from 0 (on) to 1 (where). */
  readonly condition: number;
  readonly place: number;
  /** The words "yes", "no" and "unknown" beside the rows. They come one after the other. */
  readonly says: number;
  /** The number of rows in the answer. */
  readonly rows: number;
  readonly counted: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** From 0, the picture of the film, to 1, the picture of the person. */
  readonly own: number;
}

const forSlots = (value: (i: number) => boolean): readonly number[] =>
  SLOTS.map((_, i) => (value(i) ? 1 : 0));

/** Each row stands at the place of its flight, also if some places are open. */
const OPEN: readonly number[] = SLOTS.map((_, i) => i);

/** Two tables: each pilot one time, and the flights apart. */
const APART: Rows = {
  pilots: forSlots((i) => SLOTS[i]?.first === true),
  flights: forSlots((i) => SLOTS[i]?.flight !== null),
  blanks: forSlots(() => false),
  joined: forSlots(() => false),
  places: OPEN,
  light: forSlots(() => true),
};

/** After "on": the pairs are bright. A pilot without a pair waits, and is quiet. */
const afterOn = (results: readonly Result[]): Rows => {
  const pair = (i: number): boolean => results[i]?.row === "pair";
  return {
    pilots: forSlots((i) => results[i]?.row !== "none"),
    flights: forSlots(pair),
    blanks: forSlots(() => false),
    joined: forSlots(pair),
    places: OPEN,
    light: forSlots(pair),
  };
};
/** After "left": the pilots without a pair have an empty half, and the rows have no gap. */
const afterLeft = (results: readonly Result[]): Rows => ({
  ...afterOn(results),
  blanks: forSlots((i) => results[i]?.row === "empty"),
  places: SLOTS.map((_, i) => results.slice(0, i).filter(({ row }) => row !== "none").length),
  light: forSlots((i) => results[i]?.row !== "none"),
});
/** After "where": only the rows of the answer are bright. */
export const afterWhere = (results: readonly Result[]): Rows => ({
  ...afterLeft(results),
  light: results.map((result) => (isIn(result) ? 1 : 0)),
});

const [MONDAY = null] = CONDITIONS;
const PLAIN = resultOf(null, "on");
const IN_WHERE = resultOf(MONDAY, "where");
const IN_ON = resultOf(MONDAY, "on");

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const works = (...ids: readonly StationId[]): Partial<Shot> => ({ works: lit(STATIONS, ids) });
const count = (results: readonly Result[]): Partial<Shot> => ({
  rows: rowsIn(results),
  counted: 1,
});

const START: Shot = {
  ...APART,
  mark: 0,
  stations: 0,
  works: lit(STATIONS, []),
  condition: 0,
  place: 1,
  says: 0,
  rows: 0,
  counted: 0,
  notes: lit(NOTE_IDS, []),
  own: 0,
};

function between(before: Shot, after: Shot, k: number): Shot {
  return {
    ...mixAll(before, after, k),
    // The old note goes at the start of a long motion.
    notes: mixAll(before.notes, after.notes, within(k, 0, 0.6)),
    // The words beside the rows go before the condition moves.
    says: mix(before.says, after.says, before.says > after.says ? within(k, 0, 0.4) : k),
    // A number of rows stays the same while a person can read it.
    rows: k < 0.5 ? before.rows : after.rows,
  };
}

/** All shots, in order. In between, `between` mixes two of them. */
export const FILM = filmOf(
  shotsFrom(START, { notes: START.notes, mark: 0 }, [
    ["tables", note("chen")],
    ["wish", note("wish")],

    ["on", { stations: 1, ...works("on"), ...afterOn(PLAIN), ...note("pairs") }],
    ["left", { ...works("left"), ...afterLeft(PLAIN), ...count(PLAIN), mark: 1, ...note("add") }],

    ["monday", { ...works("where"), condition: 1, counted: 0, ...note("monday") }],
    ["test", { says: 1, ...afterWhere(IN_WHERE), mark: 1, ...note("unknown") }],
    ["two", { ...count(IN_WHERE), ...note("others") }],
    ["lost", { mark: 1 }],

    ["up", { ...APART, ...works("on"), place: 0, says: 0, counted: 0, ...note("first") }],
    ["many", {}],
    ["said", {}],
    ["pass", { ...afterOn(IN_ON), ...note("pass") }],
    ["add", { ...works("left"), ...afterLeft(IN_ON), mark: 1, ...note("three") }],
    ["all", { ...works(), ...count(IN_ON), ...note("after") }],
    ["between", { ...works("left"), mark: 1, ...note("order") }],
    ["meaning", { mark: 1, ...note("meaning") }],

    ["try", { ...works(), own: 1 }],
  ]),
  between,
);
