/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";

export interface Form {
  readonly rows: { readonly top: number; readonly pitch: number; readonly height: number };
  /** The columns of the table: id, code, day, hours. */
  readonly table: {
    readonly left: number;
    readonly widths: readonly [number, number, number, number];
    readonly gap: number;
    /** From the left end of a cell to its text. */
    readonly inset: number;
  };
  /** The line of a row: one place for each flight. */
  readonly line: { readonly left: number; readonly width: number; readonly gap: number };
  /** The right end of the values. */
  readonly value: { readonly right: number; readonly size: number };
  readonly number: number;
  readonly word: number;
  /** The names of the columns, and the larger word that says what the value is. */
  readonly head: { readonly up: number; readonly size: number; readonly kind: number };
  /** The buttons of the rules: the first ones of each line of buttons, and the lines. */
  readonly chips: { readonly form: PillForm; readonly pitch: number; readonly perLine: number };
  readonly note: { readonly at: Place; readonly size: number };
  readonly wire: number;
}

const [LEFT] = CAPTION;

export const WIDE: Form = {
  rows: { top: -20, pitch: 8.5, height: 7.6 },
  table: { left: LEFT, widths: [13, 17, 15, 13], gap: 0.9, inset: 2.6 },
  line: { left: -13, width: 9.6, gap: 0.9 },
  value: { right: 66, size: 7.4 },
  number: 4.8,
  word: 3.4,
  head: { up: 2.4, size: 3.1, kind: 4 },
  chips: {
    form: { at: [LEFT, 37.4], height: 5.4, room: 2.2, gap: 1.6, size: 3.5 },
    pitch: 0,
    perLine: 6,
  },
  note: { at: [LEFT, 47.4], size: LABEL_STYLES.note.size },
  wire: 0.5,
};

export const TALL: Form = {
  rows: { top: -43, pitch: 9.8, height: 8.9 },
  table: { left: -39.5, widths: [7.4, 9, 8.6, 6.8], gap: 0.5, inset: 1.1 },
  line: { left: -4.6, width: 5.5, gap: 0.6 },
  value: { right: 38.4, size: 5.2 },
  number: 3.7,
  word: 2.9,
  head: { up: 1.4, size: 2.5, kind: 3.2 },
  chips: {
    form: { at: [-39.5, 24.6], height: 5.6, room: 1.9, gap: 1.2, size: 3.2 },
    pitch: 7.4,
    perLine: 3,
  },
  note: { at: [-39.5, 43], size: 2.95 },
  wire: 0.42,
};
