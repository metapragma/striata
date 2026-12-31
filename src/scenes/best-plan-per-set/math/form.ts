/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";

/** The right ends of the columns of a list: the sum, its result, and the result with the next table. */
export interface Ends {
  readonly sum: number;
  readonly all: number;
  readonly later: number;
}

/** A row of cards: the cards of all sets with the same number of tables. */
export interface CardRow {
  readonly top: number;
  readonly height: number;
  readonly count: number;
}

export interface Form {
  readonly cards: {
    readonly left: number;
    readonly width: number;
    readonly gap: number;
    /** The rows for one table, for two tables, and so on. */
    readonly rows: readonly [CardRow, CardRow, CardRow, CardRow];
    /** The names in a card: from its corner to the first baseline, and from a name to the next one. */
    readonly names: { readonly at: Place; readonly pitch: number; readonly size: number };
    /** From the lower right corner of a card to the end of its number. `zero`: the size in the lowest row. */
    readonly number: { readonly at: Place; readonly size: number; readonly zero: number };
  };
  /** An order as boxes in boxes, beside the card of all tables. */
  readonly order: {
    readonly left: number;
    readonly middle: number;
    readonly head: number;
    /** From an order to another one below it. */
    readonly pitch: number;
    /** The height of the box of a table, the space in a box, and the space between two things. */
    readonly height: number;
    readonly pad: number;
    readonly gap: number;
    /** The space between a name and the ends of its box. */
    readonly room: number;
    readonly name: number;
    readonly number: number;
    readonly total: number;
    readonly unit: number;
  };
  /** The cuts of a set, one below the other. The places in `ends` are the right ends of the columns. */
  readonly list: {
    readonly left: number;
    readonly head: number;
    readonly top: number;
    readonly pitch: number;
    readonly height: number;
    readonly room: number;
    readonly gap: number;
    readonly name: number;
    readonly number: number;
    /** For the three cuts of three tables, and for a set in the wide list. */
    readonly ends: Readonly<Record<"three" | "all", Ends>>;
  };
  /** The numbers of tables, orders and cuts. `ends`: the right ends of the three columns. */
  readonly work: {
    readonly ends: readonly [number, number, number];
    readonly head: number;
    readonly top: number;
    readonly pitch: number;
    readonly size: number;
  };
  readonly chips: PillForm;
  readonly wire: number;
  readonly head: number;
  readonly column: number;
  readonly note: { readonly at: Place; readonly size: number };
}

const [LEFT] = CAPTION;

export const WIDE: Form = {
  cards: {
    left: LEFT,
    width: 86,
    gap: 1.4,
    rows: [
      { top: 29.4, height: 6.2, count: 4 },
      { top: 11.6, height: 14, count: 6 },
      { top: -5.6, height: 13.6, count: 4 },
      { top: -27, height: 17.6, count: 4 },
    ],
    names: { at: [1.3, 3.5], pitch: 3.5, size: 2.9 },
    number: { at: [1.3, 1.6], size: 5.8, zero: 4 },
  },
  order: {
    left: -58.9,
    middle: -16.6,
    head: -25,
    pitch: 19,
    height: 4.4,
    pad: 1.1,
    gap: 1,
    room: 0.8,
    name: 2.6,
    number: 3.7,
    total: 6,
    unit: 2.6,
  },
  list: {
    left: 14,
    head: -25,
    top: -19,
    pitch: 7,
    height: 5.2,
    room: 1,
    gap: 0.8,
    name: 2.6,
    number: 4,
    ends: {
      three: { sum: 59, all: 66.6, later: 81.78 },
      all: { sum: 72.6, all: 81.78, later: 81.78 },
    },
  },
  work: { ends: [27, 57, 81.78], head: -25, top: -16, pitch: 9, size: 5.4 },
  chips: { at: [LEFT, 41.4], height: 5.2, room: 2.2, gap: 1.6, size: 3.7 },
  wire: 0.45,
  head: 4.3,
  column: 2.7,
  note: { at: [LEFT, 48.4], size: LABEL_STYLES.note.size },
};

export const TALL: Form = {
  cards: {
    left: -39.5,
    width: 79,
    gap: 0.9,
    rows: [
      { top: -7.8, height: 4.9, count: 4 },
      { top: -21.6, height: 11.6, count: 6 },
      { top: -34, height: 10.2, count: 4 },
      { top: -49, height: 12.8, count: 4 },
    ],
    names: { at: [0.9, 2.9], pitch: 2.9, size: 2.5 },
    number: { at: [0.9, 1.4], size: 4.8, zero: 3.4 },
  },
  order: {
    left: -18.6,
    middle: -40.4,
    head: -46.4,
    pitch: 14,
    height: 3.8,
    pad: 0.8,
    gap: 0.75,
    room: 0.45,
    name: 2.5,
    number: 2.9,
    total: 4.3,
    unit: 2.5,
  },
  list: {
    left: -39.5,
    head: 1.4,
    top: 3.4,
    pitch: 4.9,
    height: 4.2,
    room: 0.8,
    gap: 0.6,
    name: 2.5,
    number: 3.4,
    ends: {
      three: { sum: 5, all: 13, later: 30 },
      all: { sum: 26, all: 35, later: 35 },
    },
  },
  work: { ends: [-26, 12, 39.5], head: 2, top: 9, pitch: 7.4, size: 4.6 },
  chips: { at: [-39.5, 41.2], height: 4.6, room: 1.8, gap: 1.2, size: 3.2 },
  wire: 0.4,
  head: 3,
  column: 2.5,
  note: { at: [-39.5, 48.6], size: 2.95 },
};
