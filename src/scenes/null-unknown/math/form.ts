/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

export interface Form {
  /** The left end of the first place, and from one place to the next one. */
  readonly places: { readonly left: number; readonly step: number };
  /** The baseline of the words over the places. */
  readonly head: number;
  /** The first row, from one row to the next one, and the height of a row. */
  readonly rows: { readonly top: number; readonly step: number; readonly height: number };
  /** The width of the cell with the name, the space, and the width of the cell with the number. */
  readonly cells: { readonly name: number; readonly gap: number; readonly value: number };
  /** The space around the rows in the place of the answer. */
  readonly pad: number;
  /** The questions: the baseline of the first one, and from one question to the next one. */
  readonly lines: { readonly at: Place; readonly step: number };
  /** The answer of a question, from the start of the question. */
  readonly answer: Place;
  /** The question about the list: its items, and its answer, from the start of the question. */
  readonly items: { readonly at: Place; readonly size: Place; readonly gap: number };
  readonly listAnswer: Place;
  /** A click area of a question, from the start of the question. */
  readonly area: { readonly up: number; readonly size: Place };
  readonly sizes: {
    readonly name: number;
    readonly value: number;
    readonly head: number;
    readonly question: number;
    readonly answer: number;
  };
  readonly note: { readonly at: Place; readonly size: number };
  readonly wire: number;
}

const NOTE = LABEL_STYLES.note.size;

export const WIDE: Form = {
  places: { left: -20, step: 36.4 },
  head: -17.5,
  rows: { top: -12.6, step: 11, height: 9 },
  cells: { name: 17.4, gap: 0.6, value: 13.6 },
  pad: 2,
  lines: { at: [CAPTION[0], -6.4], step: 18.4 },
  answer: [0, 7],
  items: { at: [0, 3.8], size: [12.4, 8], gap: 1 },
  listAnswer: [0, 21],
  area: { up: 6.4, size: [56, 16.4] },
  sizes: { name: 5.6, value: 3.9, head: 5.6, question: 6.3, answer: 4.7 },
  note: { at: [CAPTION[0], 48.8], size: NOTE },
  wire: 0.5,
};

export const TALL: Form = {
  places: { left: -38, step: 25.9 },
  head: -10.4,
  rows: { top: -7, step: 9.8, height: 7.8 },
  cells: { name: 13, gap: 0.5, value: 10.7 },
  pad: 0.9,
  lines: { at: [-38, -37], step: 8.6 },
  answer: [38, 0],
  items: { at: [21, -4.8], size: [9.4, 6.6], gap: 0.8 },
  listAnswer: [0, 11],
  area: { up: 5.4, size: [77, 8.6] },
  sizes: { name: 4.3, value: 3, head: 4.1, question: 4.5, answer: 3.4 },
  note: { at: [-38, 48.8], size: 2.95 },
  wire: 0.4,
};
