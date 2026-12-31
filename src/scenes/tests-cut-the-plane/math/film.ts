/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import { TESTS, type Test } from "./runs";

/** The short texts below the picture, each in two parts. */
export const NOTES = {
  outside: ["Some languages stop the program then.", "Others read what lies behind the array."],
  run: ["The row gives the length,", "and the number gives the index."],
  part: ["These are the bad runs. This is only a part:", "the numbers go on without an end."],
  compiler: ["A compiler can do the same: it looks", "at the tests, and it runs nothing."],
  each: ["The bad run has an index", "that is equal to the length."],
  all: [
    "The number of a cell is 0 or more, and below",
    "the length. The two tests say exactly this.",
  ],
  type: ["The type of index is then: a whole number,", "0 or more, and less than this length."],
  few: ["Only a few languages have such types."],
  own: ["A second click takes a test away again."],
} as const satisfies Record<string, readonly string[]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

type OfTests = Readonly<Record<Test, number>>;

/** All numbers go from 0 to 1, if there is no other word. */
export interface Shot {
  /** 1: the one array is large. 0: it is a row of the grid. */
  readonly near: number;
  /** The one read at the start: its index, and how well it shows. */
  readonly one: { readonly index: number; readonly strength: number };
  /** The runs of the first array, and then the other arrays with their runs. */
  readonly row: number;
  readonly rows: number;
  /** The line of the program that reads, and the lines with the tests. */
  readonly read: number;
  readonly tests: OfTests;
  /** How far a test has cut the picture. */
  readonly cuts: OfTests;
  /** What is bright: all runs, only the runs without a cell, or only the one of the first array. */
  readonly bright: { readonly all: number; readonly bad: number; readonly three: number };
  readonly cells: number;
  readonly count: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person changes the program. */
  readonly free: number;
}

const none = lit(TESTS, []);
const LIGHT = { all: 0, bad: 0, three: 0 };
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });

const START: Shot = {
  near: 1,
  one: { index: 2, strength: 0 },
  row: 0,
  rows: 0,
  read: 0,
  tests: none,
  cuts: none,
  bright: { ...LIGHT, all: 1 },
  cells: 1,
  count: 0,
  notes: lit(NOTE_IDS, []),
  free: 0,
};
const BAD = { bright: { ...LIGHT, bad: 1 }, cells: 0 };
const ALL = { bright: { ...LIGHT, all: 1 }, cells: 1 };

/**
 * A second test never shows before the first one is gone, so the program in the picture is one
 * program at each moment. A test cuts the runs in the motion after its line has come.
 */
export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(START, { notes: lit(NOTE_IDS, []) }, [
    ["array", {}],
    ["two", { one: { index: 2, strength: 1 } }],
    ["three", { one: { index: 3, strength: 1 }, ...note("outside") }],

    ["program", { near: 0, one: { index: 3, strength: 0 }, read: 1 }],
    ["row", { row: 1 }],
    ["rows", { rows: 1 }],
    ["each", note("run")],
    ["count", { ...BAD, count: 1, ...note("part") }],

    ["low line", { tests: lit(TESTS, ["low"]), ...ALL }],
    ["low", { cuts: lit(TESTS, ["low"]) }],
    ["less line", { tests: lit(TESTS, ["low", "less"]) }],
    ["less", { cuts: lit(TESTS, ["low", "less"]) }],
    ["compiler", note("compiler")],

    ["less back", { cuts: lit(TESTS, ["low"]), count: 0 }],
    ["other", { tests: lit(TESTS, ["low", "atMost"]) }],
    ["at most", { cuts: lit(TESTS, ["low", "atMost"]), ...BAD, ...note("each") }],
    ["length three", { bright: { ...LIGHT, three: 1 }, ...note("each") }],
    ["enough", { ...BAD, count: 1 }],

    ["at most back", { cuts: lit(TESTS, ["low"]), count: 0, ...ALL }],
    ["again", { tests: lit(TESTS, ["low", "less"]) }],
    ["less again", { cuts: lit(TESTS, ["low", "less"]), count: 1 }],
    ["all numbers", note("all")],
    ["type", note("type")],
    ["few", note("few")],

    ["try", { tests: lit(TESTS, TESTS), cuts: none, free: 1, ...note("own") }],
  ]),
  (a, b, k) => {
    const mixed = mixAll(a, b, k);
    return { ...mixed, free: k < 1 ? a.free : b.free };
  },
);
