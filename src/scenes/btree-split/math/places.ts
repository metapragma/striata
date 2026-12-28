/**
 * The places and the sizes of the two forms of the picture: a wide one, and a
 * tall one for a phone. All numbers are in hundredths of the picture height. In
 * the tall form, x goes from -40 to 40.
 */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

/** The words in a row: the sizes of the number and of the name, and their places from the left end. */
export interface RowWords {
  readonly number: number;
  readonly name: number;
  /** The right end of the number. */
  readonly end: number;
  /** The left end of the name. */
  readonly tab: number;
}

/** The sizes of the pages. They get smaller when there are more pages. */
export interface Size extends RowWords {
  readonly width: number;
  /** The height of a row. */
  readonly row: number;
  /** The space between two pages. The post of a sign stands in it. */
  readonly gap: number;
  /** The upper edge of the first row. */
  readonly top: number;
  /** The height of a page of signs. */
  readonly signs: number;
}

/** The tree of the book: small pages, and each page of signs is a card with a place for each sign. */
export interface Cards {
  readonly rows: Size;
  /** The left end of the first page of rows. */
  readonly left: number;
  readonly sign: { readonly width: number; readonly height: number; readonly edge: number };
  /** The middle of the lowest cards, and the way from one floor to the next one. */
  readonly first: number;
  readonly floor: number;
}

export interface Form {
  /** The sizes for one page of rows, for two pages, and so on. */
  readonly sizes: readonly Size[];
  /** The width of an empty place for a sign, for a page of signs with the height 1. */
  readonly hole: number;
  /** The place of a row that comes to the first page, from the upper left corner of that page. */
  readonly beside: Place;
  /** It comes from this side. */
  readonly away: Place;
  readonly cards: Cards;
  /** A short text below the picture. In the tall form, each sentence has its own line. */
  readonly note: { readonly at: Place; readonly size: number; readonly line: number | null };
  /** The size of the words beside the first sign. */
  readonly halves: number;
  /** The large number, and the word after it. */
  readonly answer: {
    readonly at: Place;
    readonly size: number;
    readonly word: number;
    readonly wordSize: number;
  };
}

const wide = (width: number, row: number, gap: number, top: number, signs: number): Size => ({
  width,
  row,
  gap,
  top,
  signs,
  number: 0.75 * row,
  name: 0.52 * row,
  end: 1.12 * row,
  tab: Math.max(0.42 * width, 1.45 * row),
});

const BOOK_ROW = 5.7;

export const WIDE: Form = {
  sizes: [
    wide(50, 9.78, 0, -14, 10.6),
    wide(46.7, 8.6, 10, 2, 10.6),
    wide(42, 7.2, 7, 2, 9.6),
    wide(34.5, 6.5, 5.6, 7, 9),
    wide(28, 6, 4.6, 8, 8.6),
    wide(23.8, 5.7, 4, 9, 8.4),
  ],
  hole: 0.62,
  beside: [59, 14.67],
  away: [4, 0],
  cards: {
    rows: { ...wide(15.2, BOOK_ROW, 2.2, 12.6, 0), end: BOOK_ROW, tab: 1.26 * BOOK_ROW },
    left: -20.4,
    sign: { width: 6.6, height: 5.6, edge: 1.05 },
    first: -3.6,
    floor: 16.6,
  },
  note: { at: [CAPTION[0], 44], size: LABEL_STYLES.note.size, line: null },
  halves: LABEL_STYLES.note.size,
  answer: {
    at: [CAPTION[0], 43.78],
    size: LABEL_STYLES.giant.size,
    word: -56,
    wordSize: LABEL_STYLES.title.size,
  },
};

const tall = (
  [width, row, gap]: readonly [number, number, number],
  [top, signs]: readonly [number, number],
  [number, name, end, tab]: readonly [number, number, number, number],
): Size => ({ width, row, gap, top, signs, number, name, end, tab });

export const TALL: Form = {
  sizes: [
    tall([46, 11, 0], [-30, 10], [7.6, 5.4, 10.8, 18]),
    tall([37.4, 10, 3], [-6, 9.4], [6.8, 4.9, 9.2, 14]),
    tall([24.4, 9, 2.2], [-10, 8.8], [5.6, 4, 7.4, 9.6]),
    tall([18, 8.4, 1.9], [-5, 8.2], [4.2, 3.1, 5.4, 7]),
    tall([14.3, 8, 1.6], [-4, 7.8], [3.8, 2.8, 4.8, 6.1]),
    tall([11.9, 7.6, 1.3], [-2, 7.4], [3.3, 2.6, 4.1, 5.1]),
  ],
  hole: 0.4,
  beside: [0, 63],
  away: [0, 8],
  cards: {
    rows: tall([11.9, 6.4, 1.3], [-4, 0], [3.3, 2.6, 4.1, 5.1]),
    left: -38.95,
    sign: { width: 6.6, height: 6.2, edge: 1.15 },
    first: -20.5,
    floor: 19,
  },
  note: { at: [-36.91, 41], size: 3.45, line: 5.2 },
  halves: 3.2,
  answer: { at: [-36.91, 47.6], size: 27.27, word: -19.7, wordSize: 9.09 },
};
