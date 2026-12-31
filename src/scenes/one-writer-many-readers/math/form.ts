/** The places of the picture: a row for each CPU, and a column for each step. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import { COLUMNS } from "./copies";

export interface Form extends NoteForm {
  /** The left end of the first column, the way from one column to the next one, and the width of a cell. */
  readonly first: number;
  readonly next: number;
  readonly width: number;
  readonly radius: number;
  /** The top of the first row, the bottom of the last row, and the space between two rows of three. */
  readonly top: number;
  readonly bottom: number;
  readonly gap: number;
  /** The names of the CPUs: their left end and their size. */
  readonly name: { readonly at: number; readonly size: number };
  /** The sizes of a number in a cell, and of a counter with its name. */
  readonly number: number;
  readonly counter: number;
  /** The line of the trips: its baseline, and the sizes of the number and of the words. */
  readonly trips: { readonly y: number; readonly size: number; readonly small: number };
  readonly pills: PillForm;
  /** Where the buttons for writing begin: after those for reading, or on their own line. */
  readonly writes: number | null;
}

const { note } = LABEL_STYLES;
const [LEFT] = CAPTION;
/** The columns go to the right edge of the text. */
const columns = (first: number, right: number, gap: number) => {
  const next = (right - first + gap) / COLUMNS;
  return { first, next, width: next - gap };
};

export const WIDE: Form = {
  ...columns(-68, -LEFT, 1.2),
  radius: 2.2,
  top: -25,
  bottom: 24,
  gap: 1.4,
  name: { at: LEFT, size: 8 },
  number: 7,
  counter: 5.2,
  trips: { y: 35, size: 9, small: note.size },
  pills: { at: [LEFT, 45.4], height: 7.4, room: 3.8, gap: 1.8, size: 4.9 },
  writes: null,
  half: -LEFT,
  note: { y: 47.4, size: note.size, line: null },
};

export const TALL: Form = {
  ...columns(-30.4, 37.4, 0.7),
  radius: 1.3,
  top: -43,
  bottom: 0,
  gap: 0.9,
  name: { at: -37.4, size: 6 },
  number: 4.6,
  counter: 3.4,
  trips: { y: 8.6, size: 6.6, small: 3.3 },
  pills: { at: [-37.4, 17], height: 7.4, room: 3, gap: 1.4, size: 3.8 },
  writes: 27,
  half: 37.4,
  note: { y: 17, size: 3.3, line: 5 },
};
