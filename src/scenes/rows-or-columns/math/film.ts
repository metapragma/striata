/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { COLUMNS, CUTS, type Cut, type Question } from "./sheet";

const EACH = COLUMNS.map((_, i) => i + 1);
/** The questions of the film. */
export const QUESTIONS = {
  sum: { columns: [6], row: 0 },
  sale: { columns: EACH, row: 7 },
  two: { columns: [1, 6], row: 0 },
  three: { columns: [1, 2, 6], row: 0 },
  four: { columns: [1, 2, 3, 6], row: 0 },
  five: { columns: [1, 2, 3, 4, 6], row: 0 },
  six: { columns: EACH, row: 0 },
  file: { columns: [4], row: 0 },
  user: { columns: EACH, row: 7 },
} as const satisfies Record<string, Question>;
export type QuestionId = keyof typeof QUESTIONS;
export const QUESTION_IDS = Object.keys(QUESTIONS) as readonly QuestionId[];

/** The words of the sheet: the sales, or the rights of the users. */
export const TABLES = ["sales", "rights"] as const;
export type TableId = (typeof TABLES)[number];

/** The short texts below the picture. */
export const NOTES = {
  room: "In this scene, a block has room for 12 cells.",
  start: "At the start, no block is in the memory.",
  sheet: "The cells stay in their places. Only the cut is new.",
  large: "With 1200 sales: 100 blocks, and not 600.",
  place: "The same place in each block: the same sale.",
  also: "The day is not in the sum, but we must read it too.",
  gain: "With all columns, both cuts read the whole table.",
  both: "Real files often cut across first, then each part down.",
  mixed: "In a row, the neighbours are of different kinds.",
  shorter: "A large column then needs fewer blocks.",
  find: "Sale 7? 3 and 4 are 7, so its day is Tue.",
  change: "6 places, not 4: a full block has no room for that.",
  letters: "r: this user may read the file. w: may write.",
  list: "Cut down: each file has a list of its users.",
  real: "A real list leaves out the empty cells.",
  ring: "Cut across: each user has a list, 2 lists in a block.",
} as const;
type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** 1: the sheet is cut in this direction. Never both. */
  readonly cuts: Readonly<Record<Cut, number>>;
  /** 1: the cells of this question are bright. */
  readonly asks: Readonly<Record<QuestionId, number>>;
  /** 1: this cut has read all blocks of the question. The number stays when the sheet gets the other cut. */
  readonly read: Readonly<Record<Cut, number>>;
  /** 1: equal neighbours in the column of the days are written once. */
  readonly packed: number;
  /** 1: and then one of the days has changed. */
  readonly changed: number;
  readonly tables: Readonly<Record<TableId, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the question and the cut of the person. */
  readonly own: number;
}

const cut = (...cuts: readonly Cut[]): Partial<Shot> => ({ cuts: lit(CUTS, cuts) });
/** The question comes, and these cuts have read their blocks for it already. */
const asks = (id: QuestionId, ...done: readonly Cut[]): Partial<Shot> => ({
  asks: lit(QUESTION_IDS, [id]),
  read: lit(CUTS, done),
});
const read = (...done: readonly Cut[]): Partial<Shot> => ({ read: lit(CUTS, done) });
const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const nothing: Partial<Shot> = { asks: lit(QUESTION_IDS, []), read: lit(CUTS, []) };

const START: Shot = {
  cuts: lit(CUTS, []),
  asks: lit(QUESTION_IDS, []),
  read: lit(CUTS, []),
  packed: 0,
  changed: 0,
  tables: lit(TABLES, ["sales"]),
  notes: lit(NOTE_IDS, []),
  own: 0,
};

/** The scene goes to the first shot of a step in a very short time, so a button of a step shows its picture. */
export const FILM = filmOf(
  shotsFrom(START, { notes: START.notes }, [
    ["sheet", {}],
    ["across", { ...cut("across"), ...note("room") }],

    ["sum", { ...asks("sum"), ...note("start") }],
    ["sum across", read("across")],

    ["other cut", {}],
    ["joined", cut()],
    ["down", { ...cut("down"), ...note("sheet") }],
    ["sum down", { ...read("across", "down"), ...note("large") }],

    ["sale", asks("sale")],
    ["sale down", read("down")],
    ["place", note("place")],
    ["sale joined", cut()],
    ["sale cut", cut("across")],
    ["sale across", read("across", "down")],

    ["two", { ...cut("down"), ...asks("two", "across", "down"), ...note("also") }],
    ["three", asks("three", "across", "down")],
    ["four", asks("four", "across", "down")],
    ["five", asks("five", "across", "down")],
    ["six", { ...asks("six", "across", "down"), ...note("gain") }],
    ["both", { ...asks("two", "across", "down"), ...note("both") }],

    ["alike", { ...nothing, ...note("mixed") }],
    ["packed", { packed: 1, ...note("shorter") }],
    ["find", note("find")],
    ["change", { changed: 1, ...note("change") }],

    ["open", { packed: 0, changed: 0 }],
    ["rights", { tables: lit(TABLES, ["rights"]), ...note("letters") }],
    ["file", asks("file")],
    ["file down", { ...read("down"), ...note("list") }],
    ["user", asks("user")],
    ["user down", { ...read("down"), ...note("real") }],
    ["user joined", cut()],
    ["user cut", cut("across")],
    ["user across", { ...read("across", "down"), ...note("ring") }],

    ["try", { asks: START.asks, read: lit(CUTS, CUTS), tables: START.tables, own: 1 }],
  ]),
);
