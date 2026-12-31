/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { type Film, filmWith, lit, shotsFrom } from "../../../math/film";
import { mixAll, smoother } from "../../../math/motion";
import { DAYS, type Run, WEEKS } from "./walk";

/** The short texts at the bottom of the picture. In the tall form, each part has its own line. */
export const NOTES = {
  thousands: ["Each number is one day,", "in thousands of steps."],
  frame: [
    "The frame of a page is its place in the memory.",
    "All pages are there, none is on the disk.",
  ],
  short: [
    "This short list is the TLB. It is in the processor,",
    "so it is fast. The table is in the memory.",
  ],
  who: [
    "A look-up: the processor reads this row of the table.",
    "In some computers, the system does it.",
  ],
  bright: ["Each bright number", "needed a look into the table."],
  longest: ["The row that was not used", "for the longest time leaves."],
  fast: ["The list now changes too fast", "to show its numbers."],
  measured: [
    "The same data on 64 pages: 4.7 ns for each read.",
    "On 4,096 pages: about 13 ns. Measured on one machine.",
  ],
  real: [
    "Real lists are longer, for example 64 rows,",
    "and often a second list with a thousand or more.",
  ],
  again: ["Measured: the same data on 8 large pages,", "and each read needs 4.7 ns again."],
  price: ["Large pages have a price:", "a program that needs a little gets a whole page."],
  fits: ["All pages stay in the list,", "so the order is not important."],
  try: [
    "Click a row: this is then the last week.",
    "Or change the order, or the size of the pages.",
  ],
} as const;
type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The three sums of the film. */
export const RUNS = {
  weeks: { weeks: WEEKS, order: "weeks", size: 1 },
  days: { weeks: WEEKS, order: "days", size: 1 },
  large: { weeks: WEEKS, order: "days", size: 2 },
} as const satisfies Record<string, Run>;
type RunId = keyof typeof RUNS;
export const RUN_IDS = Object.keys(RUNS) as readonly RunId[];

/** The numbers of a shot. Between two shots, each number is on its way. */
export interface Look {
  readonly pages: number;
  readonly table: number;
  readonly list: number;
  /** 1: the first week, or all Mondays, are bright, before the program reads. */
  readonly week: number;
  readonly day: number;
  /** 1: the lines show the way of a read, and the number that it reads is bright. */
  readonly focus: number;
  /** 1: two weeks lie on each page. */
  readonly large: number;
  readonly results: Readonly<Record<RunId, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person selects the sum. */
  readonly own: number;
}

export interface Shot {
  readonly look: Look;
  readonly run: Run;
  /**
   * How many reads are done. Between two whole numbers, a read is on its way: see `BRIGHT`, `ASKED`
   * and `FOUND`.
   */
  readonly at: number;
  /** True: on the way to this shot, the reads are so fast that the list does not show their numbers. */
  readonly fast: boolean;
}

/** The picture between two shots. `k` goes from 0 to 1, and is not soft yet. */
export interface Moment {
  readonly look: Look;
  readonly before: Shot;
  readonly after: Shot;
  readonly k: number;
}

const ALL = WEEKS * DAYS.length;
const results = (...bright: readonly RunId[]) => lit(RUN_IDS, bright);
export const note = (...bright: readonly NoteId[]) => lit(NOTE_IDS, bright);

const EMPTY: Look = {
  pages: 0,
  table: 0,
  list: 0,
  week: 0,
  day: 0,
  focus: 1,
  large: 0,
  results: results(),
  notes: note(),
  own: 0,
};

/** What a shot changes: some numbers of the look, the sum, and how far it is. */
type Change = Partial<Look> & Partial<Pick<Shot, "run" | "at" | "fast">>;

const START = { ...EMPTY, run: RUNS.weeks as Run, at: 0, fast: false };
/** In one shot: a note, the light before a read, and the fast motion. They do not stay. */
const ONCE = { notes: note(), week: 0, day: 0, fast: false, focus: 1 };

/** The parts of a read at which the film stops: the number is bright, and the list has no such row. */
export const BRIGHT = 0.2;
export const ASKED = 0.45;
export const FOUND = 0.7;
/** The rows of the list have made room for the new row. */
export const MOVED = 0.85;

const SHOTS: readonly (readonly [name: string, change: Change])[] = [
  ["start", { notes: note("thousands") }],
  ["one week", { week: 1 }],
  ["one day", { day: 1 }],
  ["same sum", {}],
  ["pages", { pages: 1 }],
  ["table", { table: 1, notes: note("frame") }],
  ["list", { list: 1, notes: note("short") }],

  ["first number", { at: BRIGHT }],
  ["not in the list", { at: ASKED }],
  ["in the table", { at: FOUND, results: results("weeks"), notes: note("who") }],
  ["row comes", { at: 1 }],
  ["next number", { at: 2, notes: note("bright") }],
  ["one week done", { at: DAYS.length, focus: 0, notes: note("bright") }],
  ["four weeks done", { at: 4 * DAYS.length, focus: 0 }],
  ["page 4 comes", { at: 4 * DAYS.length + 1 }],
  ["all weeks done", { at: ALL, focus: 0 }],
  ["eight", { at: ALL, focus: 0, notes: note("bright") }],

  ["again", { run: RUNS.days, at: 0, results: results("weeks", "days") }],
  ["list is full", { at: 4, focus: 0 }],
  ["page 4", { at: 4 + ASKED }],
  ["page 0 goes", { at: 5, notes: note("longest") }],
  ["first day done", { at: WEEKS, focus: 0 }],
  ["next day", { at: WEEKS + BRIGHT }],
  ["page 0 is gone", { at: WEEKS + ASKED }],
  ["page 0 again", { at: WEEKS + 1 }],
  ["second day done", { at: 2 * WEEKS, focus: 0, notes: note("fast") }],
  ["all days done", { at: ALL, focus: 0, fast: true, notes: note("fast") }],
  ["one for each", { focus: 0, notes: note("real") }],
  ["time", { focus: 0, notes: note("measured") }],

  ["two weeks", { run: RUNS.large, at: 0, large: 1 }],
  [
    "room for all",
    { at: WEEKS, focus: 0, results: results("weeks", "days", "large"), notes: note("again") },
  ],
  ["large done", { at: ALL, focus: 0, notes: note("again") }],
  ["four", { focus: 0, notes: note("price") }],

  ["ready", { run: RUNS.days, at: ALL, focus: 0, large: 0, results: results() }],
  ["try", { focus: 0, own: 1, notes: note("try") }],
];

export const FILM: Film<Moment> = filmWith(
  shotsFrom(START, ONCE, SHOTS).map(
    ([name, { run, at, fast, ...look }]): readonly [string, Shot] => [
      name,
      { look, run, at, fast },
    ],
  ),
  (before, after, k): Moment => ({
    look: mixAll(before.look, after.look, smoother(k)),
    before,
    after,
    k,
  }),
);
