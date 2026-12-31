/** The shots of the scene, in order, and the notes at the bottom. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { ONE, type Program, SHARED, TWO } from "./memory";

/** Two parts for each note: on a phone, each part has its own line. */
export const NOTES = {
  type: ["The note gives the type of the value.", "The program knows the box only by it."],
  read: ["*p is the value in the box of p.", "Here it is 7, and the note is true."],
  copy: ["The line copies the pointer and its", "note. It does not copy the box."],
  wrong: ["A write through q changes the note of q.", "No line tells p."],
  again: ["The same line was right before,", "and no line between writes through p."],
  outside: ["A check reads the code before it runs.", "In f, nothing says one box or two."],
  apart: ["In call 1, q leads to another box.", "So the note of p must stay."],
  same: ["In call 2, the note of p must change.", "But the code of f is the same."],
  alone: ["Here, the check refuses q = p. So no", "other note can become false."],
  empty: ["To free a box is to make it empty. The", "check then refuses to read *p."],
  shared: ["From here on, p can have copies. Nobody", "counts them, so there is no way back."],
  fixed: ["8 is a number, too,", "so both notes stay true."],
  price: ["So the check refuses f, too, if q is", "shared: also in the call with two boxes."],
  lists: ["TypeScript is not so strict. There,", "a note about a list can become false."],
} as const satisfies Record<string, readonly [string, string]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** All numbers go from 0 to 1, if nothing else is said. */
export interface Shot {
  /** How well each program shows. */
  readonly two: number;
  readonly calls: number;
  readonly one: number;
  readonly shared: number;
  readonly own: number;
  /** How many lines of each program have run. */
  readonly twoAt: number;
  readonly callsAt: number;
  readonly oneAt: number;
  readonly sharedAt: number;
  /** The next line of the first program is bright, before it runs. */
  readonly next: number;
  readonly asks: number;
  /** The number of the false notes: for the first program, and for the one with one pointer. */
  readonly counted: number;
  readonly none: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const endOf = ({ lines }: Program): number => lines.length;

const START: Shot = {
  two: 1,
  calls: 0,
  one: 0,
  shared: 0,
  own: 0,
  twoAt: 0,
  callsAt: 0,
  oneAt: 0,
  sharedAt: 0,
  next: 0,
  asks: 0,
  counted: 0,
  none: 0,
  notes: lit(NOTE_IDS, []),
};
const ONCE: Partial<Shot> = { notes: START.notes, asks: 0, next: 0, counted: 0, none: 0 };

const SHOTS = shotsFrom<Shot>(START, ONCE, [
  ["start", {}],
  ["new", { twoAt: 1, ...note("type") }],
  ["read", { twoAt: 2, ...note("read") }],
  ["copy", { twoAt: 3, ...note("copy") }],

  ["ask", { asks: 1, next: 1 }],
  ["write", { twoAt: 4 }],
  ["false", { counted: 1, ...note("wrong") }],
  ["read again", { twoAt: endOf(TWO), counted: 1, ...note("again") }],

  ["function", { two: 0, calls: 1, ...note("outside") }],
  ["written", { callsAt: 1 }],
  ["apart", note("apart")],
  ["same", note("same")],

  ["alone", { calls: 0, one: 1, oneAt: 1 }],
  ["to text", { oneAt: 2, ...note("alone") }],
  ["back", { oneAt: 3, none: 1, ...note("alone") }],
  ["freed", { oneAt: endOf(ONE), none: 1, ...note("empty") }],

  ["share", { one: 0, shared: 1, sharedAt: 1 }],
  ["is shared", { sharedAt: 2, ...note("shared") }],
  ["second", { sharedAt: 3 }],
  ["same type", { sharedAt: 4, ...note("fixed") }],
  ["refused", { sharedAt: endOf(SHARED), ...note("price") }],
  ["lists", note("lists")],

  ["try", { shared: 0, own: 1 }],
]);

export const FILM = filmOf(SHOTS);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
/** The last shot is the picture of the person. */
export const LAST = FILM.names.length - 1;
