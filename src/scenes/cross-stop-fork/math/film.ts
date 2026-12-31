/** The shots of the scene, in order, and the notes. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { codeOf, MOVES, type Move, NAMES, type Name, type Picks, SYSTEMS } from "./moves";

/** The function of the first step. */
export const SWAP: Picks = ["b", "a"];
/** The two functions that have only one move, beside the cross: the names that they get, and their results. */
export const ONE_MOVE = [
  { move: "stop", names: NAMES, picks: ["a"] },
  { move: "fork", names: ["a"], picks: ["a", "a"] },
] as const satisfies readonly {
  readonly move: Move;
  readonly names: readonly Name[];
  readonly picks: Picks;
}[];
/** The code with an if, and the function of each way through it. */
export const RUNS = [
  { name: "if ok", picks: ["a", "b"] },
  { name: "if not ok", picks: ["b", "a"] },
] as const satisfies readonly { readonly name: string; readonly picks: Picks }[];
export const IF_CODE = `return ok ? ${codeOf(RUNS[0].picks)} : ${codeOf(RUNS[1].picks)}`;

/** Two parts for each note: on a phone, each part has its own line. */
export const NOTES = {
  code: ["As code:", `function f(a, b) { return ${codeOf(SWAP)}; }`],
  place: ["The right side is one result", "with two places, read from the top."],
  lost: [`This function returns only ${codeOf(ONE_MOVE[0].picks)}.`, "One coin is lost."],
  copied: [
    `This function gets only ${ONE_MOVE[1].names[0]}.`,
    `It returns ${codeOf(ONE_MOVE[1].picks)}: one coin becomes two.`,
  ],
  numbers: ["For a number, this is fine. For a coin,", "a stop and a fork are wrong."],
  safe: ["No coin becomes two. And none is lost:", "two places need both coins."],
  three: ["With 3 places, a fork needs no stop:", "[a, b, a] uses both names."],
  once: ["Now the function uses each coin once,", "and it keeps their order."],
  switches: [
    "It checks the code before it runs, and it can",
    "allow a fork for a number, not for a coin.",
  ],
  affine: ["In Rust, a coin can go to a new name.", "After that, the old name is not valid."],
  relevant: ["This fits a message that somebody", "must read, perhaps two times."],
  linear: ["This fits a coin,", "or a file that somebody must close."],
  settings: [
    `Three switches have ${2 ** MOVES.length} settings.`,
    `The books give a name to these ${SYSTEMS.length}.`,
  ],
  ways: ["A type system counts the uses on each", "way through the code, before it runs."],
} as const satisfies Record<string, readonly [string, string]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** All numbers go from 0 to 1, if nothing else is said. */
export interface Shot {
  /** How much of the line to each place of the first function is there. */
  readonly lines: readonly [upper: number, lower: number];
  /** The place of the first function. 0: large, 1: beside the two others, 2: one of four. */
  readonly first: number;
  /** The two other functions with one move come. */
  readonly stop: number;
  readonly fork: number;
  /** How well the functions show. */
  readonly four: number;
  /** The other three of the four functions come. */
  readonly others: number;
  /** The moves that are forbidden now, and the switches that say it. */
  readonly forbidden: Readonly<Record<Move, number>>;
  readonly switches: number;
  /** How well the number of the functions that stay shows. */
  readonly count: number;
  /** The moves below each function. */
  readonly why: number;
  /** The answers to the question. */
  readonly asks: number;
  /** The number of rows of the table. */
  readonly rows: number;
  readonly table: number;
  /** The code with an if, its two ways, and their lines. */
  readonly code: number;
  readonly ways: number;
  readonly runs: number;
  /** The picture of the last step. */
  readonly own: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const START: Shot = {
  lines: [0, 0],
  first: 0,
  stop: 0,
  fork: 0,
  four: 1,
  others: 0,
  forbidden: lit(MOVES, []),
  switches: 0,
  count: 0,
  why: 0,
  asks: 0,
  rows: 0,
  table: 1,
  code: 0,
  ways: 0,
  runs: 0,
  own: 0,
  notes: lit(NOTE_IDS, []),
};
const ONCE: Partial<Shot> = { notes: START.notes, asks: 0 };
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const forbid = (...moves: readonly Move[]) => ({ forbidden: lit(MOVES, moves) });

const SHOTS = shotsFrom<Shot>(START, ONCE, [
  ["names", note("code")],
  ["line of a", { lines: [0, 1], ...note("code") }],
  ["line of b", { lines: [1, 1], ...note("code") }],
  ["crossed", note("place")],

  ["cross", { first: 1 }],
  ["stop", { stop: 1, ...note("lost") }],
  ["fork", { fork: 1, ...note("copied") }],
  ["all three", note("numbers")],

  ["one of four", { first: 2 }],
  ["four", { others: 1, switches: 1, count: 1 }],
  ["no fork", { ...forbid("fork"), ...note("safe") }],
  ["ask", { ...forbid(), count: 0, asks: 1 }],
  ["no stop", { ...forbid("stop"), count: 1, why: 1, ...note("three") }],
  ["no move", { ...forbid(...MOVES), ...note("once") }],

  ["ordinary", { four: 0, switches: 0, count: 0, rows: 1, ...note("switches") }],
  ["affine", { rows: 2, ...note("affine") }],
  ["relevant", { rows: 3, ...note("relevant") }],
  ["linear", { rows: 4, ...note("linear") }],
  ["ordered", { rows: 5, ...note("settings") }],

  ["if", { table: 0, code: 1 }],
  ["ways", { ways: 1 }],
  ["runs", { runs: 1 }],
  ["one run", note("ways")],

  ["try", { code: 0, ways: 0, own: 1 }],
]);

export const FILM = filmOf(SHOTS);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
/** The last shot is the picture of the person. */
export const LAST = FILM.names.length - 1;
