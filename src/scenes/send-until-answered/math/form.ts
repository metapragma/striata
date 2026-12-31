/**
 * The places of the picture, in its two forms. One payment is one large row. Two and three
 * payments are smaller rows, one below the other.
 */
import { type TextAt, textAt } from "../../../math/drawing";

/** The places for a number of rows. All heights are from the top of a row. */
export interface Places {
  /** The top of each row. A row that is not there yet is behind the row before it. */
  readonly tops: readonly [number, number, number];
  /** The left end of each bank, and its size. */
  readonly ada: number;
  readonly bo: number;
  readonly bank: readonly [width: number, height: number];
  /** A person and the money: from the end of the box, and the size. */
  readonly person: { readonly x: number; readonly size: number };
  readonly money: { readonly x: number; readonly size: number };
  /** The place of the number of the message. */
  readonly tile: { readonly width: number; readonly gap: number; readonly size: number };
  /** The middle of the two lanes, and a message in it. */
  readonly lanes: { readonly message: number; readonly answer: number };
  readonly pill: {
    readonly height: number;
    /** The part with the money, and the part with the number. */
    readonly money: number;
    readonly number: number;
    readonly answer: number;
    readonly size: number;
    readonly words: number;
  };
  /** The words below a bank. */
  readonly note: { readonly down: number; readonly size: number };
}

export interface Form {
  readonly radius: number;
  /** The space of a bank around its boxes. */
  readonly rim: number;
  /** The space of the band around the banks. */
  readonly edge: number;
  /** From a message at a door to the bank. */
  readonly door: number;
  readonly one: Places;
  readonly two: Places;
  readonly three: Places;
  /** The names of the banks above one row: the space above it, and the size. */
  readonly name: { readonly up: number; readonly size: number };
  /** The name of a row, and the money together. The heights are from the top of the row. */
  readonly head: TextAt;
  readonly together: TextAt;
  readonly sum: TextAt;
  /** How many copies came. */
  readonly copies: TextAt;
  /** The money together for one row. */
  readonly alone: TextAt;
  readonly cover: { readonly size: number };
  /** In the band: the space below the last note. */
  readonly bandEnd: number;
}

const WIDE_ROWS = {
  ada: -57,
  bo: 21,
  person: { x: 2, size: 4.9 },
  money: { x: 2, size: 8 },
  tile: { width: 8.4, gap: 1.2, size: 7.4 },
  pill: { height: 7.6, money: 9.4, number: 6.6, answer: 13.4, size: 5.6, words: 4.4 },
} as const;

export const WIDE: Form = {
  radius: 2,
  rim: 1.2,
  edge: 2.6,
  door: 2,
  one: {
    tops: [-10, -10, -10],
    ada: -80.6,
    bo: 40.6,
    bank: [40, 26],
    person: { x: 3, size: 6.6 },
    money: { x: 3, size: 11.4 },
    tile: { width: 11, gap: 1.4, size: 9.6 },
    lanes: { message: 6.4, answer: 19.6 },
    pill: { height: 10, money: 12.4, number: 9, answer: 18, size: 7.4, words: 5.6 },
    note: { down: 33, size: 5.6 },
  },
  two: {
    ...WIDE_ROWS,
    tops: [-24.6, 11.6, 11.6],
    bank: [36, 20],
    lanes: { message: 4.8, answer: 15.2 },
    note: { down: 25.8, size: 4.4 },
  },
  three: {
    ...WIDE_ROWS,
    tops: [-26, 0, 26],
    bank: [36, 15],
    lanes: { message: 3.4, answer: 11.8 },
    pill: { ...WIDE_ROWS.pill, height: 6.8 },
    note: { down: 20, size: 3.8 },
  },
  name: { up: 4.2, size: 5.6 },
  head: textAt(-81.78, 5.2, 3.56, "start", "note"),
  together: textAt(62.4, 5.2, 3.56, "start", "note"),
  sum: textAt(62.4, 14.6, 10),
  copies: textAt(0, 4.8, 3.8, "middle", "note"),
  alone: textAt(-81.78, 43, 9),
  cover: { size: 15 },
  bandEnd: 1.8,
};

const TALL_ROWS = {
  ada: -38,
  bo: 12,
  person: { x: 1.4, size: 3.8 },
  money: { x: 1.4, size: 5.8 },
  tile: { width: 5.4, gap: 0.9, size: 5.4 },
  pill: { height: 7, money: 7, number: 5.4, answer: 11, size: 4.6, words: 3.7 },
} as const;

export const TALL: Form = {
  radius: 1.6,
  rim: 0.6,
  edge: 1.2,
  door: 1.4,
  one: {
    ...TALL_ROWS,
    tops: [-16, -16, -16],
    bank: [26, 22],
    lanes: { message: 5.4, answer: 16.6 },
    note: { down: 27.4, size: 4.2 },
  },
  two: {
    ...TALL_ROWS,
    tops: [-31, 9, 9],
    bank: [26, 20],
    lanes: { message: 4.8, answer: 15.2 },
    note: { down: 25.2, size: 4 },
  },
  three: {
    ...TALL_ROWS,
    tops: [-32, -4, 24],
    bank: [26, 14],
    lanes: { message: 3, answer: 11 },
    pill: { ...TALL_ROWS.pill, height: 6 },
    note: { down: 18.4, size: 3.6 },
  },
  name: { up: 3.4, size: 4.6 },
  head: textAt(0, -3, 3.4, "middle", "note"),
  together: textAt(26, -3, 3.4, "end", "note"),
  sum: textAt(38.6, -3, 6.6, "end"),
  copies: textAt(0, 4.4, 3.4, "middle", "note"),
  alone: textAt(-38.6, 24, 7),
  cover: { size: 13 },
  bandEnd: 1.4,
};
