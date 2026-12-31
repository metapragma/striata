/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { FLIGHTS } from "./totals";

/** The rows of the message below each machine. */
export const ROWS = ["sum", "count", "average", "shortest"] as const;
export type Row = (typeof ROWS)[number];

/** The machines of the film: a wall after the second flight, and one after the third flight. */
export const WALLS = 0b00110;
/** The flight that goes in the film: the one of 1 hour. */
export const GOES = 3;

/** The short texts below the picture. */
export const NOTES = {
  start: "Each square is one hour.",
  sum: "10 + 8 + 6 = 24 hours. No flight leaves its machine.",
  level: "The level is the average: 5, 8 and 2.",
  ask: "The machines send 5, 8 and 2.",
  said: "Without walls, all 24 squares would level at 4.",
  why: "(5 + 8 + 2) / 3 = 5. But the counts are 2, 1 and 3.",
  send: "24 / 6 = 4. The middle value still needs all flights.",
  shortest: "The shortest of 4, 8 and 1 is 1.",
  drop: "Sum 24 − 1 = 23, count 6 − 1 = 5. No flight is read.",
  lost: "For the shortest, machine 3 sent only the 1.",
  read: "The shortest of 4, 8 and 2 is 2.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

type OfRows = Readonly<Record<Row, number>>;
export interface Shot {
  /** The rows of the messages that are there, and the totals of all flights. */
  readonly rows: OfRows;
  readonly totals: OfRows;
  /** The numbers that the machines send now: they are bright. */
  readonly sends: OfRows;
  /** Only the machine of the flight that goes sends a number. */
  readonly only: number;
  /** The flights that are bright. */
  readonly bright: Readonly<Record<number, number>>;
  /** From 0 to 1, the squares of each machine level. */
  readonly level: number;
  /** From 0 to 1, the walls go, and all squares level. */
  readonly open: number;
  /** A total is not known yet: a question mark stands at its place. */
  readonly asks: number;
  /** The flight goes. */
  readonly gone: number;
  /** The machine has read its flights again. */
  readonly read: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** The marks for the clicks are there, and the note about the choice of the person. */
  readonly marks: number;
  /** From 0, the picture of the film, to 1, the picture of the person. */
  readonly own: number;
}

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const rows = (...some: readonly Row[]): Partial<Shot> => ({ rows: lit(ROWS, some) });
const totals = (...some: readonly Row[]): Partial<Shot> => ({ totals: lit(ROWS, some) });
const sends = (...some: readonly Row[]): Partial<Shot> => ({ sends: lit(ROWS, some) });
const bright = (...some: readonly number[]): Partial<Shot> => ({ bright: lit(FLIGHTS, some) });

const ONCE = { notes: lit(NOTE_IDS, []), sends: lit(ROWS, []) } satisfies Partial<Shot>;
const START = {
  ...rows(),
  ...totals(),
  only: 0,
  bright: forAll(FLIGHTS, () => 1),
  level: 0,
  open: 0,
  asks: 0,
  gone: 0,
  read: 0,
  marks: 0,
  own: 0,
  ...ONCE,
} as Shot;

/** All shots, in order. */
export const FILM = filmOf(
  shotsFrom(START, ONCE, [
    ["start", { ...note("start") }],
    ["sum", { ...rows("sum"), ...totals("sum"), ...sends("sum"), ...note("sum") }],

    ["level", { level: 1, ...rows("sum", "average"), ...sends("average"), ...note("level") }],
    ["ask", { asks: 1, ...totals("sum", "average"), ...sends("average"), ...note("ask") }],
    ["said", { asks: 0, open: 1, ...note("said") }],

    ["why", { open: 0, ...rows("sum", "count", "average"), ...sends("count"), ...note("why") }],
    ["send", { ...totals("sum", "count", "average"), ...sends("sum", "count"), ...note("send") }],

    [
      "shortest",
      { level: 0, ...rows(...ROWS), ...totals(...ROWS), ...sends("shortest"), ...note("shortest") },
    ],

    ["drop", { gone: 1, only: 1, ...bright(), ...sends("sum", "count"), ...note("drop") }],
    ["lost", { ...sends("shortest"), ...note("lost") }],
    ["read", { read: 1, ...bright(4, 5), ...sends("shortest"), ...note("read") }],

    [
      "back",
      {
        gone: 0,
        only: 0,
        ...bright(...FLIGHTS),
        ...sends("sum", "count", "shortest"),
        marks: 1,
      },
    ],
    ["try", { own: 1, ...sends("sum", "count", "shortest") }],
  ]),
);
