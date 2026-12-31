/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmWith, forAll, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, smoother, staggered } from "../../../math/motion";
import { PLACES, RULE_IDS, type RuleId } from "./windows";

/** The short texts below the picture. */
export const NOTES = {
  start: "Six flights of four pilots. The id names the pilot.",
  one: "Its window: the flights of pilot 10. 3 + 5 = 8 hours.",
  each: "Each number stands in the column of its flight.",
  melt: "Four pilots, four rows. Only the id and the sum stay.",
  back: "In SQL: sum(hours) over (partition by id)",
  day: "The pilot is not important here. 3 + 4 + 6 = 13.",
  ask: "Its window goes up to its own day.",
  said: "Monday comes in as a whole, so both flights show 7.",
  steps: "If day is a date: sum(hours) over (order by day)",
  row: "Now Monday has 3 and 7. Its order is not fixed.",
  two: "KV3 and OS2: 6 + 5 = 11. The first row is alone.",
  first: "No flight is longer than KV3, so its rank is 1.",
  rank: "OS1, OS1 and KV4 all have 3 hours, so all have rank 4.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

type Row = (typeof ROWS)[number];
const ROWS = [0, 1, 2, 3, 4, 5] as const;

export interface Shot {
  /** The rule that says which rows are in a set. */
  readonly rules: Readonly<Record<RuleId, number>>;
  /** The rows that have their line of numbers. */
  readonly lines: Readonly<Record<number, number>>;
  /** The numbers of the first line on their way from the table to the line. */
  readonly way: number;
  /** The rows that the picture looks at: their lines are bright, and the rows of their sets. */
  readonly looks: Readonly<Record<number, number>>;
  /** All rows of the table are bright. */
  readonly all: number;
  /** A question is open: the rows of the window stay quiet, so the picture does not give the answer. */
  readonly asks: number;
  /** Equal lines melt into one, as in a group. */
  readonly melt: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** From 0, the picture of the film, to 1, the picture of the person. */
  readonly own: number;
}

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const rule = (id: RuleId): Partial<Shot> => ({ rules: lit(RULE_IDS, [id]) });
const lines = (...rows: readonly Row[]): Partial<Shot> => ({ lines: lit(PLACES, rows) });
const looks = (...rows: readonly Row[]): Partial<Shot> => ({ looks: lit(PLACES, rows) });

const ONCE = { notes: lit(NOTE_IDS, []), all: 0, asks: 0 } satisfies Partial<Shot>;
const START = {
  ...rule("pilot"),
  ...lines(),
  ...looks(),
  way: 0,
  melt: 0,
  own: 0,
  ...ONCE,
} as Shot;

/** All shots, in order. */
export const FILM = filmWith(
  shotsFrom(START, ONCE, [
    ["start", { all: 1, ...note("start") }],
    ["one", { ...lines(0), ...looks(0), way: 1, ...note("one") }],
    ["each", { ...lines(...ROWS), ...looks(2), ...note("each") }],

    ["melt", { melt: 1, all: 1, ...looks(), ...note("melt") }],
    ["back", { melt: 0, ...looks(0, 3), ...note("back") }],

    ["day", { ...rule("day"), ...lines(2), ...looks(2), ...note("day") }],
    ["ask", { ...looks(0), asks: 1, ...note("ask") }],
    ["said", { ...lines(0, 1, 2), ...looks(0, 1), ...note("said") }],
    ["steps", { ...lines(...ROWS), ...looks(3, 4, 5), ...note("steps") }],

    ["row", { ...rule("row"), ...looks(0, 1), ...note("row") }],
    ["two", { ...rule("two"), ...looks(3), ...note("two") }],

    ["first", { ...rule("longer"), ...looks(2), ...note("first") }],
    ["rank", { ...looks(1), ...note("rank") }],
    ["try", { own: 1 }],
  ]),
  (before: Shot, after: Shot, k: number): Shot => ({
    ...mixAll(before, after, smoother(k)),
    // The lines come one after the other, from the first row to the last one.
    lines: forAll(PLACES, (i) =>
      mix(before.lines[i] ?? 0, after.lines[i] ?? 0, smoother(staggered(k, i, PLACES.length, 3))),
    ),
  }),
);
