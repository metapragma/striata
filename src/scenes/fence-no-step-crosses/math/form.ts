/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import type { Point } from "./board";

export interface Form extends NoteForm {
  /** The place of the start, and the way from a point to the next one. */
  readonly start: Place;
  readonly gap: number;
  /** How many columns of points are to the right and to the left of the start, and how many rows above and below it. */
  readonly columns: number;
  readonly rows: number;
  /** The size of the words on the board, and where the name of the set is. */
  readonly name: number;
  readonly set: Point;
  /** The three facts below the board: the size, and the place of each one. */
  readonly facts: { readonly size: number; readonly at: readonly [Place, Place, Place] };
  /** The answer: its lines have the places of a note. */
  readonly answer: number;
  readonly pills: PillForm;
}

const LEFT = CAPTION[0];
export const WIDE: Form = {
  half: -LEFT,
  start: [0, 2],
  gap: 12.58,
  columns: 6,
  rows: 2,
  name: 5.6,
  set: [4, -1.5],
  facts: {
    size: 4.6,
    at: [
      [LEFT, 39.8],
      [-28.5, 39.8],
      [33.5, 39.8],
    ],
  },
  answer: LABEL_STYLES.value.size,
  note: { y: 47, size: LABEL_STYLES.note.size, line: null },
  pills: { at: [LEFT, 45.6], height: 6.8, room: 3, gap: 2, size: 4.2 },
};

export const TALL: Form = {
  half: 38,
  start: [0, -18],
  gap: 10.86,
  columns: 3,
  rows: 2,
  name: 4.8,
  set: [2.35, -1.5],
  facts: {
    size: 4.6,
    at: [
      [-38, 17],
      [-38, 22.8],
      [-38, 28.6],
    ],
  },
  answer: 4.6,
  note: { y: 37, size: 3.3, line: 4.8 },
  pills: { at: [-38, 38], height: 7.4, room: 2.6, gap: 1.6, size: 3.9 },
};
