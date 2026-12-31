/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import { FIRST, LINES, type LineId, type Order, type Start } from "./code";

/** The numbers at the start: first the one test that finds nothing, and then the test that does. */
export const ZERO: Start = { a: 1, b: 9, c: 0 };
export const TWO: Start = { a: 1, b: 9, c: 2 };

/**
 * The orders that the film shows beside the first one, and the orders on the way to them: from one
 * order to the next one, one line goes up. A line has the same number in each order.
 */
export const WRONG: Order = [0, 1, 3, 2, 4];
const TO_MIXED: Order = [2, 0, 1, 3, 4];
export const MIXED: Order = [2, 0, 3, 1, 4];
const TO_SUMS: Order = [1, 2, 0, 3, 4];
export const SUMS: Order = [1, 0, 2, 3, 4];

/** The short texts below the picture, each in two parts. */
export const NOTES = {
  start: ["Each line changes one register.", "The registers start with 1, 9 and 0."],
  run: ["Each line makes a box. Its wires show", "the values that the line reads."],
  equal: ["All three registers end with", "the same numbers in both orders."],
  zero: ["0 × 2 is 0. So the first test", "could not see the swap."],
  two: ["In the first order, r1 is 70.", "In the new order, it is 98."],
  many: ["Three registers of 32 bits can start", "in 79 billion billion billion ways."],
  names: ["a, b and c stand for any number.", "Boxes with their wires are a graph."],
  expression: ["On the left, r1 ends with", "(a + b + 4) × (b − c × 2)."],
  takes: ["So on the right, r1 ends with", "(a + b + 4) × (b − c)."],
  reads: ["The lines come in another order,", "but each one reads the same values."],
  straight: ["This is for straight code: no jumps,", "no memory, and no line that can fail."],
  sums: ["On the right, the 4 comes first: a + 4 + b.", "On the left, it is a + b + 4."],
  form: ["The check never says yes to a wrong order,", "but it says no to some good ones."],
  /** The model gives this text: it depends on the order of the person. */
  own: [],
} as const satisfies Record<string, readonly string[]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The place of each line in an order, from 0 on. */
export const rowsOf = (order: Order) => forAll(LINES, (line: LineId) => order.indexOf(line));

/** All numbers go from 0 to 1, if there is no other word. */
export interface Shot {
  /** The number of lines that have run, in the first order and in the new one. */
  readonly ran: { readonly first: number; readonly other: number };
  /** The new order: if it is there, and the place of each line. */
  readonly there: number;
  readonly rows: Readonly<Record<LineId, number>>;
  /** The line that goes up now, over the other lines. */
  readonly lifted: LineId | null;
  /** 1: the register r3 starts with 2, and not with 0. */
  readonly two: number;
  /** 1: there are names in place of the numbers. */
  readonly names: number;
  /** 1: what is equal in both orders is quiet, and the registers that end equal have a bright name. */
  readonly compare: number;
  /** A copy of the graph of the new order, and its way to the first one. */
  readonly copied: number;
  readonly way: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person changes the new order. */
  readonly free: number;
}

const ALL = LINES.length;
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const START: Shot = {
  ran: { first: 0, other: 0 },
  there: 0,
  rows: rowsOf(FIRST),
  lifted: null,
  two: 0,
  names: 0,
  compare: 0,
  copied: 0,
  way: 0,
  notes: lit(NOTE_IDS, []),
  free: 0,
};
/** The values of the new order are away, and its lines can change their places. */
const CLEAR = { ran: { first: ALL, other: 0 }, compare: 0 };
const DONE = { ran: { first: ALL, other: ALL } };

export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(START, { notes: lit(NOTE_IDS, []) }, [
    ["start", note("start")],
    ["run", { ran: { first: ALL, other: 0 }, ...note("run") }],

    ["copy", { there: 1 }],
    ["swap", { rows: rowsOf(WRONG) }],
    ["again", DONE],
    ["equal", { compare: 1, ...note("equal") }],
    ["two", { two: 1, ...note("zero") }],
    ["not", note("two")],

    ["many", note("many")],
    ["names", { names: 1, compare: 0, ...note("names") }],
    ["expression", note("expression")],
    ["takes", { compare: 1, ...note("takes") }],

    ["clear", CLEAR],
    ["to mixed", { rows: rowsOf(TO_MIXED) }],
    ["mixed", { rows: rowsOf(MIXED) }],
    ["ran", DONE],
    ["same", { compare: 1, ...note("reads") }],
    ["fit", { copied: 1, way: 1 }],
    ["straight", { copied: 0, ...note("straight") }],

    ["clear sums", CLEAR],
    ["to sums", { rows: rowsOf(TO_SUMS) }],
    ["sums order", { rows: rowsOf(SUMS) }],
    ["sums ran", DONE],
    ["sums", { compare: 1, ...note("sums") }],
    ["form", note("form")],

    ["clear own", CLEAR],
    ["own order", { rows: rowsOf(FIRST) }],
    ["own", { ...DONE, compare: 1 }],
    ["try", { free: 1, ...note("own") }],
  ]),
  (a, b, k) => ({
    ...mixAll(a, b, k),
    lifted: k > 0 && k < 1 ? (LINES.find((line) => b.rows[line] < a.rows[line]) ?? null) : null,
    free: k < 1 ? a.free : b.free,
  }),
);

/** In the last step, the lines have the order of the person. */
export const momentOf = (shot: Shot, order: Order): Shot =>
  shot.free < 1 ? shot : { ...shot, rows: rowsOf(order) };
