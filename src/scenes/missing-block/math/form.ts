/** The places of the picture, in the wide form and in the form for a phone. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";
import type { LaneForm } from "../../../math/lanes";
import type { NoteForm } from "../../../math/parts";
import type { Status } from "./film";

export interface Form extends NoteForm {
  /** The columns of bits. */
  readonly lanes: LaneForm;
  /** The middle of the first row, the way to the next row, and the height of a bit. */
  readonly rows: { readonly first: number; readonly step: number; readonly height: number };
  readonly names: { readonly size: number; readonly up: number };
  readonly bit: number;
  /** The price: on its card, and beside its row of bits. */
  readonly price: { readonly card: number; readonly x: number; readonly size: number };
  /** The words about a disk: the left end, and the way down from the middle of the row. */
  readonly status: {
    readonly x: number;
    readonly down: number;
    readonly size: number;
    readonly words: Readonly<Record<Status, string>>;
  };
  /** The number of 1s below each column: the middle of the number, and the baseline of its word. */
  readonly counts: {
    readonly y: number;
    readonly size: number;
    readonly word: number;
    readonly small: number;
  };
  /** The upper and the lower end of the band behind a column. */
  readonly band: readonly [top: number, bottom: number];
  readonly line: number;
}

const { note, value } = LABEL_STYLES;
const LEFT = CAPTION[0];

export const WIDE: Form = {
  half: -LEFT,
  lanes: { left: -55.5, step: 15 },
  rows: { first: -23.4, step: 10.2, height: 8.9 },
  names: { size: value.size, up: 0 },
  bit: 6.4,
  price: { card: 7.4, x: 43.4, size: 7.4 },
  status: {
    x: 53,
    down: 0,
    size: note.size,
    words: {
      "": "",
      broken: "broken",
      "made again": "made again",
      used: "read, then written",
      "not read": "not read",
    },
  },
  counts: { y: 28.8, size: 6.4, word: 37, small: note.size },
  band: [-29.2, 39],
  line: 0.5,
  note: { y: 48.6, size: note.size, line: null },
};

const TALL_LEFT = -38;

export const TALL: Form = {
  half: -TALL_LEFT,
  lanes: { left: -20.6, step: 7.6 },
  rows: { first: -40.4, step: 13.2, height: 10.6 },
  names: { size: 3.6, up: 1.7 },
  bit: 5.2,
  price: { card: 6.6, x: 31.4, size: 6 },
  status: {
    x: TALL_LEFT,
    down: 3,
    size: 2.7,
    words: {
      "": "",
      broken: "broken",
      "made again": "made again",
      used: "read, written",
      "not read": "not read",
    },
  },
  counts: { y: 25, size: 5.4, word: 32.2, small: 2.8 },
  band: [-47, 33.8],
  line: 0.45,
  note: { y: 43.2, size: 3.3, line: 4.6 },
};
