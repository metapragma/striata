/** The places of the two rows, when they stand alone and large, in the two forms of the picture. */
import type { Form, Rows } from "../../../math/cut/form";
import { TALL, WIDE } from "../../../math/cut/form";
import { CAPTION } from "../../../math/drawing";

/** The word below the two rows: its place, on the baseline, and its size. */
interface Answer {
  readonly y: number;
  readonly size: number;
}

/** The table, the two large rows, and the space below them. */
export interface Places {
  readonly table: Form;
  readonly pair: Form;
  /** The space before the letters of a cell of the two rows. */
  readonly pad: number;
  /** How far the two parts go down, because no word stands below them. */
  readonly down: number;
  readonly answer: Answer;
  /** How far the line between two equal names goes to the left of the table. */
  readonly left: number;
}

const wideRows: Rows = {
  pitch: 16.9,
  height: 16,
  radius: 5.5,
  sizes: { name: 10, base: 7, id: 11.5, code: 10, day: 6 },
  down: 3.8,
};

const tallRows: Rows = {
  pitch: 14.4,
  height: 13.6,
  radius: 4.4,
  sizes: { name: 5.6, base: 3.9, id: 6.4, code: 5.6, day: 3.4 },
  down: 2.15,
};

export const WIDE_PLACES: Places = {
  table: WIDE,
  pair: {
    ...WIDE,
    top: -15,
    open: wideRows,
    dense: wideRows,
    pilots: {
      whole: { width: 84, before: 6, between: 12, after: 5 },
      apart: { width: 74, before: 5.5, between: 8.5, after: 4 },
    },
    beside: { code: 6.5, day: 38, width: 56 },
    alone: { key: 5, code: 26.5, day: 53, width: 70 },
    apart: { pilots: CAPTION[0], flights: 11.78, top: -6.55 },
    headSize: 3.9,
    headUp: 2.9,
    name: { size: 8, up: 9 },
    line: [0.55, 0.35],
    dot: [1, 0.7],
  },
  pad: 5,
  down: 8,
  answer: { y: 38, size: 20 },
  left: -5.5,
};

export const TALL_PLACES: Places = {
  table: TALL,
  pair: {
    ...TALL,
    top: -20,
    open: tallRows,
    dense: tallRows,
    pilots: {
      whole: { width: 43, before: 2.6, between: 4.4, after: 2.6 },
      apart: { width: 37, before: 1.8, between: 2.2, after: 1.8 },
    },
    beside: { code: 4, day: 20.5, width: 32 },
    alone: { key: 1.8, code: 11.4, day: 24.6, width: 33.5 },
    apart: { pilots: -38.5, flights: 5, top: -12.8 },
    headSize: 2.6,
    headUp: 2,
    name: { size: 6, up: 6.4 },
    line: [0.42, 0.28],
    dot: [0.75, 0.55],
  },
  pad: 2.6,
  down: 6,
  answer: { y: 26, size: 14 },
  left: -4,
};
