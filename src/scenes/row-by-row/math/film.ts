/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmWith, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, smoother } from "../../../math/motion";
import { FIRST, ORDERS, type Order } from "./plan";

/** The short texts below the picture. */
export const NOTES = {
  plan: "“Where” tests the day. “Join” looks up the pilot by id.",
  orders: "Finish an operation first, or finish a row first.",
  unit: "Six tests and three look-ups are nine moves.",
  early: "The second flight has passed both operations.",
  wait: "“Where” has tested six rows. Three did not pass.",
  store: "Rows that wait need space: in memory, or on the disk.",
  start: "The join starts when “where” has finished.",
  end: "The moves are the same. Only their order is different.",
  pipe: "A row that passes goes on at once, without a wait.",
  sort: "Three rows go into the sort: three more moves.",
  before: "Row by row, it came at move 3 before.",
  later: "A row further down can have a code that comes first.",
  still: "Two flights are not tested yet.",
  small: "Of these three codes, KV4 comes first.",
  ends: "The rows wait in the sort. Then a new pipeline starts.",
  need: "If the rows already come by code, no sort is needed.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** How many moves are done. The same number holds for both orders. */
  readonly clock: number;
  /** How well the line of cells shows. */
  readonly cells: number;
  /** The sort at the end of the plan: 0 is no sort. */
  readonly sort: number;
  /** The line behind the sort, row by row: the pipeline ends there. */
  readonly ends: number;
  /** The order that the words speak about. */
  readonly speaks: Readonly<Record<Order, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** From 0, the picture of the film, to 1, the picture of the person. */
  readonly own: number;
}

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const speaks = (...orders: readonly Order[]): Partial<Shot> => ({ speaks: lit(ORDERS, orders) });

const START: Shot = {
  clock: 0,
  cells: 0,
  sort: 0,
  ends: 0,
  speaks: lit(ORDERS, ORDERS),
  notes: lit(NOTE_IDS, []),
  own: 0,
};

/** All shots, in order. The clock goes on at one speed, and all other parts start and stop softly. */
export const FILM = filmWith(
  shotsFrom(START, { notes: START.notes, speaks: START.speaks, ends: 0 }, [
    ["plan", note("plan")],
    ["orders", { cells: 1, ...note("orders") }],
    ["unit", note("unit")],

    ["three", { clock: 3, ...speaks("by row"), ...note("early") }],
    ["six", { clock: 6, ...speaks("by operation"), ...note("wait") }],
    ["store", { ...speaks("by operation"), ...note("store") }],
    ["seven", { clock: 7, ...speaks("by operation"), ...note("start") }],
    ["nine", { clock: 9, ...note("end") }],
    ["pipe", { ...speaks("by row"), ...note("pipe") }],

    ["again", { clock: 0 }],
    ["sort", { sort: 1, ...note("sort") }],
    ["when", note("before")],
    ["said", note("before")],
    ["four", { clock: 4, ...speaks("by row"), ...note("later") }],
    ["eight", { clock: 8, ...speaks("by row"), ...note("still") }],
    ["eleven", { clock: 11 }],
    ["twelve", { clock: 12, ...note("small") }],
    ["ends", { ends: 1, ...speaks("by row"), ...note("ends") }],
    ["need", { ends: 1, ...speaks("by row"), ...note("need") }],

    ["try", { clock: FIRST, own: 1 }],
  ]),
  (before: Shot, after: Shot, k: number): Shot => ({
    ...mixAll(before, after, smoother(k)),
    clock: mix(before.clock, after.clock, k),
  }),
);
