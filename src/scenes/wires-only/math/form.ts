/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

/** A function: a box with the inputs at its left side and the places of the results at its right side. */
export interface BoxForm {
  readonly at: Place;
  /** From the middle to the right side and to the lower side. */
  readonly half: Place;
  /** From the middle of the box to the middle of its inputs: to the side, and up or down. */
  readonly side: number;
  readonly row: number;
  readonly tile: number;
  /** The size of the letter T, and of the word "int". */
  readonly letter: number;
  readonly word: number;
  /** Two wires to one input end above and below its middle. */
  readonly split: number;
  readonly wire: number;
}

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  readonly large: BoxForm;
  /** The values outside: from the middle of the function to their middle, their size, and their words. */
  readonly cards: {
    readonly side: number;
    readonly size: readonly [width: number, height: number];
    readonly word: number;
  };
  /** The four functions: the middle of each column and of each row. */
  readonly four: {
    readonly across: readonly [number, number];
    readonly down: readonly [number, number];
    readonly box: Omit<BoxForm, "at">;
    /** The name below a function, and the numbers beside it. */
    readonly name: { readonly down: number; readonly size: number };
    readonly number: { readonly side: number; readonly size: number };
  };
  /** How many functions there are: the middle of the number, and the word on its baseline. */
  readonly count: {
    readonly at: Place;
    readonly size: number;
    readonly word: { readonly at: Place; readonly size: number };
  };
  /** The dark inside of a closed function: the space to the inputs and to the sides, and its sign. */
  readonly inside: { readonly gap: number; readonly edge: number; readonly size: number };
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

const NOTE = LABEL_STYLES.note.size;

export const WIDE: Form = {
  half: -CAPTION[0],
  large: {
    at: [0, 7],
    half: [38, 30],
    side: 26,
    row: 14.5,
    tile: 14,
    letter: 8.6,
    word: 6.6,
    split: 2,
    wire: 0.9,
  },
  cards: { side: 62, size: [28, 17], word: 9 },
  four: {
    across: [-54, 6],
    down: [-12, 23],
    box: {
      half: [20, 12],
      side: 13,
      row: 5.4,
      tile: 7.4,
      letter: 4.8,
      word: 3.8,
      split: 1.1,
      wire: 0.6,
    },
    name: { down: 17, size: NOTE },
    number: { side: 24, size: 6.4 },
  },
  count: { at: [59, -1], size: 40, word: { at: [59, 23], size: LABEL_STYLES.name.size } },
  inside: { gap: 3, edge: 4, size: LABEL_STYLES.big.size },
  note: { y: 47.6, size: NOTE, line: null },
};

export const TALL: Form = {
  half: 38,
  large: {
    at: [0, -9],
    half: [18.6, 25],
    side: 13,
    row: 12,
    tile: 8.6,
    letter: 5.4,
    word: 4.3,
    split: 1.4,
    wire: 0.7,
  },
  cards: { side: 30.2, size: [15.2, 13], word: 5.8 },
  four: {
    across: [-19.5, 19.5],
    down: [-34, -5],
    box: {
      half: [12, 10],
      side: 7.6,
      row: 4.7,
      tile: 6.2,
      letter: 4.1,
      word: 3.2,
      split: 0.9,
      wire: 0.55,
    },
    name: { down: 14.4, size: 3.3 },
    number: { side: 15, size: 5 },
  },
  count: { at: [-13, 25], size: 20, word: { at: [8, 28], size: 6 } },
  inside: { gap: 2, edge: 3, size: 12 },
  note: { y: 40.4, size: 3.3, line: 4.3 },
};
