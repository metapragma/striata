/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

export interface Form {
  /** The names of the rows start here. */
  readonly left: number;
  /** The columns of the flights: the left end of the first one, their width, and the way to the next one. */
  readonly columns: { readonly left: number; readonly width: number; readonly pitch: number };
  /** The squares: the bottom of the lowest one, their height, and the way to the next one. */
  readonly squares: { readonly ground: number; readonly height: number; readonly pitch: number };
  /** The marks above the walls: their middle, and half of their size. The click areas are larger. */
  readonly marks: { readonly y: number; readonly half: number; readonly area: number };
  /** The box with the number of the machine, below its flights. */
  readonly tray: { readonly top: number; readonly height: number };
  /** The rows of the messages: the middle of the first one, the way to the next one, and the height of a box. */
  readonly rows: { readonly first: number; readonly pitch: number; readonly height: number };
  /** The middle of the totals of all flights. */
  readonly all: { readonly x: number; readonly size: number };
  readonly number: number;
  /** The number of hours in the lowest square of a flight. */
  readonly hours: number;
  readonly word: number;
  readonly note: { readonly at: Place; readonly size: number };
  readonly wire: number;
}

const [LEFT] = CAPTION;

export const WIDE: Form = {
  left: LEFT,
  columns: { left: -54, width: 12.8, pitch: 16.2 },
  squares: { ground: 7.6, height: 3.9, pitch: 4.25 },
  marks: { y: -29.2, half: 1.4, area: 2.4 },
  tray: { top: 8.4, height: 5.4 },
  rows: { first: 18, pitch: 6.7, height: 5.7 },
  all: { x: 62, size: 7 },
  number: 4.6,
  hours: 3.5,
  word: 3.4,
  note: { at: [LEFT, 47.4], size: LABEL_STYLES.note.size },
  wire: 0.7,
};

export const TALL: Form = {
  left: -39.5,
  columns: { left: -25.5, width: 6.9, pitch: 8.7 },
  squares: { ground: -4.4, height: 4.1, pitch: 4.45 },
  marks: { y: -43.6, half: 1.2, area: 2.6 },
  tray: { top: -3.6, height: 5.8 },
  rows: { first: 7, pitch: 7.8, height: 6.6 },
  all: { x: 34.6, size: 5.6 },
  number: 4,
  hours: 3.3,
  word: 2.9,
  note: { at: [-39.5, 43], size: 2.95 },
  wire: 0.6,
};
