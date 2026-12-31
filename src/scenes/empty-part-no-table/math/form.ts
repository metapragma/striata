/** The places and the sizes of the picture: for a wide screen, and for a phone. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm } from "../../../math/parts";

/** Some lines, each with a large number and a few words after it. */
export interface LinesForm {
  /** The left end of the name above the lines, on its baseline. */
  readonly name: Place;
  /** The baseline of the first line, and the way to the next one. */
  readonly y: number;
  readonly step: number;
  /** The x at which the number ends, or at which it starts, and the x at which the words start. */
  readonly number: number;
  readonly words: number;
  readonly size: number;
  readonly note: number;
}

export interface Form extends NoteForm {
  /** The upper edge of the first row of entries. */
  readonly top: number;
  /** The way from a row to the next one, in one table and when the table is cut. */
  readonly row: { readonly whole: number; readonly cut: number };
  /** The height of an entry. */
  readonly height: number;
  readonly gap: number;
  readonly radius: number;
  /** The entries: the left edge before and after the directory comes, and the way to the next entry. */
  readonly grid: { readonly alone: number; readonly beside: number; readonly step: number };
  readonly size: number;
  /** The space for the frame of a part, at the left of the part. */
  readonly tag: number;
  /** The directory at the left. */
  readonly directory: { readonly left: number; readonly width: number };
  /** The digits above and beside the entries, and the names of the parts of the picture. */
  readonly head: { readonly up: number; readonly side: number; readonly size: number };
  /** `parts`: the left end of the name above the parts, beside the name of the directory. */
  readonly name: { readonly up: number; readonly size: number; readonly parts: number };
  readonly none: number;
  readonly address: LinesForm;
  readonly entries: LinesForm;
}

const NOTE = LABEL_STYLES.note.size;
const DATA = LABEL_STYLES.data.size;

export const WIDE: Form = {
  half: -CAPTION[0],
  top: -18.4,
  row: { whole: 5, cut: 6 },
  height: 4.7,
  gap: 0.5,
  radius: 0.9,
  grid: { alone: -77.6, beside: -49, step: 8.4 },
  size: 4.2,
  tag: 6.4,
  directory: { left: -77.6, width: 14 },
  head: { up: 1.5, side: 1.6, size: DATA },
  name: { up: 6.4, size: 5.8, parts: -49 },
  none: DATA,
  address: { name: [44, -24.8], y: -14, step: 9.4, number: 44, words: 65.5, size: 8.6, note: NOTE },
  entries: { name: [44, 13], y: 23.5, step: 9, number: 57.5, words: 59.6, size: 8.6, note: NOTE },
  note: { y: 48.4, size: DATA, line: null },
};

export const TALL: Form = {
  half: 38,
  top: -39.6,
  row: { whole: 4.7, cut: 5.5 },
  height: 4.4,
  gap: 0.4,
  radius: 0.7,
  grid: { alone: -34.6, beside: -19.6, step: 5.76 },
  size: 3.5,
  tag: 4,
  directory: { left: -34.6, width: 8.4 },
  head: { up: 1.2, side: 1, size: 2.7 },
  name: { up: 4.6, size: 4.8, parts: -14.4 },
  none: 2.6,
  address: { name: [-38, 21.6], y: 29, step: 7.4, number: -38, words: -20.4, size: 6.8, note: 3 },
  entries: { name: [4, 21.6], y: 28.4, step: 5.7, number: 15.6, words: 17.4, size: 6.2, note: 3 },
  note: { y: 45.2, size: 2.8, line: 3.7 },
};
