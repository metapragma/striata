/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { type Day, dayOf, FOUND, PRICES, type Price } from "./shop";

export const NOTES = {
  name: "Such a new row is called a phantom.",
  order: `Ada first: ${FOUND.length} and ${FOUND.length}. Ben first: ${FOUND.length + 1} and ${FOUND.length + 1}.`,
  locks: "These locks are called next-key locks.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The questions. The picture has a row of pills with the answers for each one. */
export type Question = "change" | "still" | "outside";
export const QUESTIONS: readonly Question[] = ["change", "still", "outside"];

/** What the two people do, in the row of times. `three` and `two` are the second count of Ada. */
export type CardId = "first" | "adds" | "waits" | "three" | "two" | "later";
export const CARD_IDS: readonly CardId[] = ["first", "adds", "waits", "three", "two", "later"];

/** The book of Ben at one price. */
export interface Book {
  readonly here: number;
  /** The arrow to the next row, with the answer. */
  readonly asks: number;
  /** 0: above the line, 1: on the line. */
  readonly added: number;
}

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  readonly things: number;
  readonly range: number;
  /** The found rows are bright and have their numbers, and the row of times is there. */
  readonly counted: number;
  /** 1: the numbers are the ones of the second count. */
  readonly recounted: number;
  readonly locks: number;
  /** 1: each lock reaches back to the row before. */
  readonly wide: number;
  /** The lock of the next row after the range. */
  readonly more: number;
  /** 1: the part of the range without a lock is bright. */
  readonly open: number;
  readonly books: Readonly<Record<Price, Book>>;
  readonly cards: Readonly<Record<CardId, number>>;
  /** 1: the second count is the same as the first one, and the picture says so. */
  readonly right: number;
  readonly asks: Readonly<Record<Question, number>>;
  /** 1: the person can choose a price and the locks. */
  readonly buttons: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const AWAY: Book = { here: 0, asks: 0, added: 0 };
const books = (price?: Price, book: Partial<Book> = {}) =>
  forAll(PRICES, (one) => (one === price ? { ...AWAY, here: 1, ...book } : AWAY));
const cards = (...ids: readonly CardId[]) => lit(CARD_IDS, ids);

const START: Shot = {
  things: 0,
  range: 0,
  counted: 0,
  recounted: 0,
  locks: 0,
  wide: 0,
  more: 0,
  open: 0,
  books: books(),
  cards: cards(),
  right: 0,
  asks: lit(QUESTIONS, []),
  buttons: 0,
  notes: lit(NOTE_IDS, []),
};
const asks = (question: Question) => lit(QUESTIONS, [question]);
const notes = (id: NoteId) => lit(NOTE_IDS, [id]);
/** A question and a note are there for one shot only. */
const ONCE = { asks: START.asks, notes: START.notes };

export const FILM = filmOf<Shot>([
  ["empty", START],
  ...shotsFrom<Shot>(START, ONCE, [
    ["things", { things: 1 }],
    ["range", { range: 1 }],
    ["first count", { counted: 1, cards: cards("first") }],
    ["locks", { locks: 1 }],
    ["ask change", { asks: asks("change") }],
    ["book", { books: books(14) }],
    ["added", { books: books(14, { added: 1 }), cards: cards("first", "adds") }],
    ["second count", { recounted: 1, cards: cards("first", "adds", "three") }],
    ["name", { notes: notes("name") }],
    ["no order", { notes: notes("order") }],

    // The book goes away where it is.
    ["next day", { books: books(14, { here: 0, added: 1 }), recounted: 0, cards: cards("first") }],
    ["wide locks", { books: books(), wide: 1 }],
    ["14 asks", { books: books(14, { asks: 1 }) }],
    ["14 waits", { cards: cards("first", "waits") }],
    ["ask still", { asks: asks("still") }],
    ["open", { open: 1 }],
    ["14 goes", { books: books(14, { here: 0, asks: 1 }), cards: cards("first"), open: 0 }],
    ["19 comes", { books: books(19) }],
    ["19 asks", { books: books(19, { asks: 1 }) }],
    ["19 added", { books: books(19, { asks: 1, added: 1 }), cards: cards("first", "adds") }],
    ["three again", { recounted: 1, cards: cards("first", "adds", "three") }],

    ["third day", { books: books(19, { here: 0, added: 1 }), recounted: 0, cards: cards("first") }],
    ["one more", { books: books(), more: 1 }],
    ["19 waits", { books: books(19, { asks: 1 }), cards: cards("first", "waits") }],
    ["still two", { recounted: 1, cards: cards("first", "waits", "two"), right: 1 }],
    [
      "19 goes",
      { books: books(19, { here: 0, asks: 1 }), recounted: 0, right: 0, cards: cards("first") },
    ],
    ["23 comes", { books: books(23) }],
    ["ask outside", { asks: asks("outside") }],
    ["23 waits", { books: books(23, { asks: 1 }), cards: cards("first", "waits") }],
    ["too much", { notes: notes("locks") }],
    ["count of 23", { recounted: 1, cards: cards("first", "waits", "two"), right: 1 }],
    // The locks go first, and then the book comes in.
    ["done", { books: books(23), locks: 0 }],
    [
      "later",
      {
        books: books(23, { added: 1 }),
        cards: cards("first", "waits", "two", "later"),
      },
    ],

    [
      "last day",
      {
        books: books(23, { here: 0, added: 1 }),
        wide: 0,
        more: 0,
        recounted: 0,
        right: 0,
        cards: cards("first"),
      },
    ],
    ["try", { ...ends(dayOf(14, "row")), buttons: 1 }],
  ]),
]);

/** The end of a day, after the second count of Ada. A person who waits is still there. */
function ends({ price, locks, asks: isAsking, waits, counts }: Day): Partial<Shot> {
  const isSame = counts[0] === counts[1];
  return {
    locks: 1,
    wide: locks === "row" ? 0 : 1,
    more: locks === "more" ? 1 : 0,
    books: books(price, { asks: isAsking ? 1 : 0, added: waits ? 0 : 1 }),
    recounted: 1,
    cards: cards("first", waits ? "waits" : "adds", isSame ? "two" : "three"),
    right: isSame ? 1 : 0,
  };
}

/** The last step: the day that the person chooses. */
export const tried = (day: Day): Shot => ({ ...FILM.at(shotOf("try")), ...ends(day) });

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
