/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import type { Size } from "./moves";

/** A text below a function: from the middle of the function to its baseline. */
interface Below {
  readonly down: number;
  readonly size: number;
}
/** A function: a box with the names at its left side and the places of the result at its right side. */
export interface BoxForm {
  readonly at: Place;
  /** From the middle to the right side and to the lower side. */
  readonly half: Place;
  /** From the middle of the box to the middle of its names, and the way from row to row. */
  readonly side: number;
  readonly row: number;
  readonly tile: number;
  readonly letter: number;
  readonly wire: number;
  /** The result as code, and a second text above it, below it or in its place. */
  readonly code: Below;
  readonly word: Below;
}
type Small = Omit<BoxForm, "at">;

export interface Form extends NoteForm {
  readonly large: BoxForm;
  /** Three functions side by side, and two of them for the code with an if. */
  readonly three: { readonly at: readonly [Place, Place, Place]; readonly box: Small };
  readonly runs: {
    readonly at: readonly [Place, Place];
    readonly code: Place;
    readonly size: number;
  };
  /** The grid for all functions with this number of places. */
  readonly grids: Readonly<
    Record<
      Size,
      { readonly across: readonly number[]; readonly down: readonly number[]; readonly box: Small }
    >
  >;
  /** The three switches: the left end of the first one, at the height of their middle. */
  readonly switches: SwitchForm;
  /** How many functions stay: the left end of the number, and the words beside it or below it. */
  readonly count: { readonly at: Place; readonly size: number };
  readonly words: { readonly at: Place; readonly size: number };
  /** The name of the setting, and what it promises. */
  readonly system: {
    readonly name: Below & { readonly x: number };
    readonly promise: Below & { readonly x: number };
  };
  readonly table: {
    /** The middle of the first row, and the way to the next one. */
    readonly top: number;
    readonly step: number;
    /** From the middle of a row to the baselines of its two texts, and their left ends. */
    readonly name: Below & { readonly x: number };
    readonly promise: Below & { readonly x: number };
    readonly switches: SwitchForm;
  };
  readonly answers: PillForm;
  readonly sizes: PillForm;
}
export interface SwitchForm {
  readonly at: Place;
  readonly size: readonly [width: number, height: number];
  readonly gap: number;
  readonly word: number;
}

const NOTE = LABEL_STYLES.note.size;
const NAME = LABEL_STYLES.name.size;
const LEFT = CAPTION[0];
/** The left end of the column beside the functions. */
const BESIDE = 34;

const FOUR: Small = {
  half: [20, 11.5],
  side: 13,
  row: 10.6,
  tile: 7.4,
  letter: 5,
  wire: 0.6,
  code: { down: 16.2, size: 4 },
  word: { down: 20.4, size: 3.3 },
};
const FOUR_TALL: Small = {
  half: [15.5, 9.6],
  side: 10,
  row: 9,
  tile: 6.4,
  letter: 4.3,
  wire: 0.55,
  code: { down: 13.5, size: 3.6 },
  word: { down: 17.2, size: 3 },
};

export const WIDE: Form = {
  half: -LEFT,
  large: {
    at: [0, 3],
    half: [40, 24],
    side: 27,
    row: 22,
    tile: 15,
    letter: 9.4,
    wire: 0.9,
    code: { down: 34, size: 7 },
    word: { down: 27, size: NAME },
  },
  three: {
    at: [
      [-55, 0],
      [0, 0],
      [55, 0],
    ],
    box: {
      half: [24, 17],
      side: 16,
      row: 15.4,
      tile: 10.4,
      letter: 6.8,
      wire: 0.75,
      code: { down: 35.6, size: 4.8 },
      word: { down: 27, size: 8.4 },
    },
  },
  runs: {
    at: [
      [-55, 12],
      [0, 12],
    ],
    code: [LEFT, -16],
    size: 7,
  },
  grids: {
    1: { across: [-61.78, -12], down: [6], box: FOUR },
    2: { across: [-61.78, -12], down: [-17.2, 17.6], box: FOUR },
    3: {
      across: [-69.8, -42.9, -16, 10.9],
      down: [-17.4, 18.4],
      box: {
        half: [12, 11.4],
        side: 7.8,
        row: 7.1,
        tile: 5.6,
        letter: 4,
        wire: 0.5,
        code: { down: 15.6, size: 3.6 },
        word: { down: 19.4, size: 3 },
      },
    },
  },
  switches: { at: [BESIDE, -23.6], size: [14.6, 7.4], gap: 1.6, word: 4.6 },
  count: { at: [BESIDE, 2], size: 34 },
  words: { at: [BESIDE, 22], size: NAME },
  system: {
    name: { x: BESIDE, down: 22, size: NAME },
    promise: { x: BESIDE, down: 28.6, size: NOTE },
  },
  table: {
    top: -22,
    step: 14,
    name: { x: LEFT, down: 2.2, size: 7.4 },
    promise: { x: 32, down: 1.4, size: 4.4 },
    switches: { at: [-38, 0], size: [18, 8.4], gap: 2, word: 5.4 },
  },
  answers: { at: [BESIDE, 2], height: 9, room: 5.4, gap: 3, size: 6.4 },
  sizes: { at: [LEFT, 45.2], height: 6.6, room: 3.4, gap: 2, size: 4.4 },
  note: { y: 47.6, size: NOTE, line: null },
};

export const TALL: Form = {
  half: 38,
  large: {
    at: [0, -16],
    half: [32, 23],
    side: 20,
    row: 20,
    tile: 13,
    letter: 8,
    wire: 0.8,
    code: { down: 33, size: 6 },
    word: { down: 20.6, size: 6 },
  },
  three: {
    at: [
      [-26, -18],
      [0, -18],
      [26, -18],
    ],
    box: {
      half: [12, 13],
      side: 7.6,
      row: 12,
      tile: 6.8,
      letter: 4.6,
      wire: 0.6,
      code: { down: 27, size: 3.8 },
      word: { down: 20.6, size: 6 },
    },
  },
  runs: {
    at: [
      [-19.5, -2],
      [19.5, -2],
    ],
    code: [-38, -34],
    size: 5,
  },
  grids: {
    1: { across: [-20, 20], down: [-24], box: FOUR_TALL },
    2: { across: [-20, 20], down: [-39, -8], box: FOUR_TALL },
    3: {
      across: [-29.1, -9.7, 9.7, 29.1],
      down: [-38.4, -8.4],
      box: {
        half: [9, 10],
        side: 5.7,
        row: 6.3,
        tile: 4.8,
        letter: 3.4,
        wire: 0.45,
        code: { down: 13.7, size: 3 },
        word: { down: 17.2, size: 2.7 },
      },
    },
  },
  switches: { at: [-38, 16], size: [22, 7], gap: 2, word: 4.4 },
  count: { at: [-38, 29], size: 17 },
  words: { at: [-26, 31], size: 6 },
  system: {
    name: { x: -26, down: 28.6, size: 6 },
    promise: { x: -26, down: 34, size: 3.3 },
  },
  table: {
    top: -42,
    step: 16.4,
    name: { x: -38, down: 0, size: 5.6 },
    promise: { x: -38, down: 5.2, size: 3.2 },
    switches: { at: [0.4, 0], size: [11.6, 6], gap: 1.4, word: 3.6 },
  },
  answers: { at: [-38, 29], height: 8, room: 5, gap: 3, size: 5.6 },
  sizes: { at: [-38, 44], height: 6.4, room: 2.6, gap: 1.6, size: 4 },
  note: { y: 41.6, size: 3.3, line: 4.4 },
};
