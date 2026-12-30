/**
 * The places of the picture. Time goes to the right. Each price has a row, and below the
 * rows is the work of Ada and of Ben. The values that Ben gets stand at the right end of
 * the rows.
 */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import { END, START } from "./film";
import type { Row } from "./store";

/** The heights that change when the third row comes in. */
export interface Rows {
  /** The middle of each row. */
  readonly row: Readonly<Record<Row, number>>;
  readonly thickness: number;
  /** The baseline of the name of each row. */
  readonly name: Readonly<Record<Row, number>>;
  readonly ada: number;
  readonly ben: number;
}

export interface Form {
  /** Where the rows start and end. */
  readonly ends: readonly [start: number, end: number];
  readonly rows: { readonly two: Rows; readonly three: Rows };
  readonly nameSize: number;
  readonly radius: number;
  /** The size of a price in its row, and its room at the left. */
  readonly value: number;
  readonly room: number;
  /** A new price before the end of the work: its height, and its distance from the row. */
  readonly draft: { readonly height: number; readonly gap: number; readonly size: number };
  /** The height of the work of a person, and the size of the words in it. */
  readonly work: number;
  readonly inWork: number;
  readonly clock: number;
  /** The room of a time that is a button. */
  readonly button: readonly [room: number, height: number];
  /** The values that Ben gets: their middle, their size, and the words above them. */
  readonly got: { readonly x: number; readonly size: number; readonly clear: number };
  readonly line: number;
  readonly dot: number;
  /** The answers to a question, side by side from the left. */
  readonly pills: {
    readonly at: Place;
    readonly height: number;
    readonly room: number;
    readonly gap: number;
    readonly size: number;
  };
  readonly note: Place;
}

const { value, count, name, note } = LABEL_STYLES;

export const WIDE: Form = {
  ends: [-62, 54],
  rows: {
    two: {
      row: { shop: -12.5, web: 9.5, shirts: 28 },
      thickness: 14,
      name: { shop: -10.4, web: 11.6, shirts: 30 },
      ada: 27.4,
      ben: 35.6,
    },
    three: {
      row: { shop: -13.5, web: 2.5, shirts: 18.5 },
      thickness: 13,
      name: { shop: -11.4, web: 4.6, shirts: 20.6 },
      ada: 31,
      ben: 32,
    },
  },
  nameSize: 6.2,
  radius: 2,
  value: 6,
  room: 2.4,
  draft: { height: 6, gap: 0.8, size: 5 },
  work: 5.8,
  inWork: 4.2,
  clock: -24.4,
  button: [2, 5.6],
  got: { x: 70.5, size: count.size * 1.3, clear: 5.4 },
  line: 0.9,
  dot: 1.5,
  pills: { at: [CAPTION[0], 45], height: 8, room: 5, gap: 3, size: value.size },
  note: [CAPTION[0], 46.4],
};

/** The names stand above the rows, so that the rows are longer. */
export const TALL: Form = {
  ends: [-37.4, 21.6],
  rows: {
    two: {
      row: { shop: -27.4, web: -2.4, shirts: 18 },
      thickness: 12,
      name: { shop: -35.4, web: -10.4, shirts: 12 },
      ada: 18.4,
      ben: 26.6,
    },
    three: {
      row: { shop: -29.4, web: -11.4, shirts: 6.6 },
      thickness: 10,
      name: { shop: -36, web: -18, shirts: 0 },
      ada: 20,
      ben: 21,
    },
  },
  nameSize: 4.9,
  radius: 1.6,
  value: 4.6,
  room: 0.9,
  draft: { height: 5, gap: 0.7, size: 4 },
  work: 6,
  inWork: 3.9,
  clock: -45,
  button: [0.9, 5],
  got: { x: 31, size: name.size, clear: 5 },
  line: 0.8,
  dot: 1.3,
  pills: { at: [-37.4, 38.6], height: 7.4, room: 3.2, gap: 2, size: 4.4 },
  note: [-37.4, 45.6 + note.size * 0.3],
};

/** The place of a time on the way to the right. */
export function placeOf({ ends }: Form, time: number): number {
  return ends[0] + ((time - START) / (END - START)) * (ends[1] - ends[0]);
}
