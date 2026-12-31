/** The places of the picture. Time goes to the right, and each person has a row. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import { END } from "./visits";

export interface Form extends NoteForm {
  /** The left end and the right end of the time. */
  readonly ends: readonly [left: number, right: number];
  /** The middle of the first bar, and the way to the next row. */
  readonly first: number;
  readonly next: number;
  /** From the middle of a row up to the top of its place for a click. The name is in this place. */
  readonly top: number;
  readonly thickness: number;
  readonly radius: number;
  /** A word in a bar: its size, and its place after the left end of the bar. */
  readonly word: number;
  readonly room: number;
  /** From the middle of a bar down to the baseline of the name. The name is at the left edge. */
  readonly name: { readonly size: number; readonly down: number };
  /** The minutes that a person waits, at the right edge, and the word for them. */
  readonly sum: { readonly size: number; readonly small: number; readonly place: Place };
  /** The numbers of the time below the last row. */
  readonly times: number;
  readonly pills: PillForm;
}

const { value, note } = LABEL_STYLES;
const [LEFT] = CAPTION;

export const WIDE: Form = {
  ends: [-64, 63],
  first: -24.4,
  next: 13,
  top: 6.5,
  thickness: 9.4,
  radius: 1.8,
  word: 4.4,
  room: 1.8,
  name: { size: 7, down: 2.2 },
  sum: { size: 6.4, small: note.size, place: [0, 5.2] },
  times: 38.4,
  pills: { at: [LEFT, 46], height: 7.6, room: 4.6, gap: 2.4, size: value.size },
  half: -LEFT,
  note: { y: 47.4, size: note.size, line: null },
};

export const TALL: Form = {
  ends: [-37.4, 37.4],
  first: -38.8,
  next: 14.8,
  top: 10.2,
  thickness: 7.8,
  radius: 1,
  word: 2.9,
  room: 0.5,
  name: { size: 5, down: -5.4 },
  sum: { size: 5, small: 3, place: [-1.4, 0] },
  times: 29.4,
  pills: { at: [-37.4, 38], height: 7, room: 2.6, gap: 1.6, size: 3.7 },
  half: 37.4,
  note: { y: 39, size: 3.3, line: 5 },
};

/** The place of a time. */
export const xOf = ({ ends: [left, right] }: Form, time: number): number =>
  left + (time / END) * (right - left);
