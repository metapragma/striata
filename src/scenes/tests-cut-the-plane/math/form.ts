/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { Test } from "./runs";

/** A row of cells: the upper left corner of the cell 0, and the way to the next cell. */
export interface CellForm {
  readonly at: Place;
  readonly across: number;
  readonly height: number;
  /** The baseline of the numbers of the cells, and the size of these numbers. */
  readonly names: { readonly y: number; readonly size: number };
  /** The right end of the length beside the row, and its size. */
  readonly length: { readonly x: number; readonly size: number };
  /** The size of the number on a run. */
  readonly number: number;
}

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  /** The one array at the start. */
  readonly near: CellForm;
  /** The grid: `at` is the corner of the cell 0 of the first row. */
  readonly grid: CellForm;
  /** The baselines of the words "index" and "length", from their left ends. */
  readonly words: { readonly index: Place; readonly length: Place; readonly size: number };
  /** The signs for "and so on": right of the numbers of the cells, and below the lengths. */
  readonly more: { readonly right: Place; readonly below: Place };
  /** The program: the first line, the way to the next one, and its two columns. */
  readonly program: {
    readonly y: number;
    readonly line: number;
    readonly word: number;
    readonly test: readonly [left: number, right: number];
    readonly height: number;
    readonly size: number;
    readonly small: number;
  };
  /** The number of the runs without a cell: its right end on its baseline, and its two lines of words. */
  readonly count: {
    readonly at: Place;
    readonly size: number;
    readonly words: readonly [Place, Place];
    readonly word: number;
  };
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

/** The lines of the program with the tests, from the first one on. */
export const LINE_OF: Readonly<Record<Test, number>> = { low: 0, less: 1, atMost: 2 };

const LEFT = CAPTION[0];
const NOTE = LABEL_STYLES.note.size;

export const WIDE: Form = {
  half: -LEFT,
  near: {
    at: [-50, -8],
    across: 20,
    height: 20,
    names: { y: -11, size: LABEL_STYLES.value.size },
    length: { x: -58, size: 11 },
    number: 10,
  },
  grid: {
    at: [-42, -17],
    across: 10,
    height: 10,
    names: { y: -19.5, size: 3.8 },
    length: { x: -68, size: 5.4 },
    number: 4.8,
  },
  words: { index: [-61, -25.5], length: [LEFT, -19.5], size: NOTE },
  more: { right: [20, -19.5], below: [-70, 38.5] },
  program: {
    y: -14,
    line: 10.4,
    word: 30,
    test: [39, 79],
    height: 8.8,
    size: LABEL_STYLES.value.size,
    small: NOTE,
  },
  count: {
    at: [53, 39],
    size: LABEL_STYLES.big.size,
    words: [
      [57, 32],
      [57, 38.6],
    ],
    word: LABEL_STYLES.value.size,
  },
  note: { y: 47.6, size: NOTE, line: null },
};

export const TALL: Form = {
  half: 38,
  near: {
    at: [-20, -26],
    across: 14.4,
    height: 14.4,
    names: { y: -29, size: 4.6 },
    length: { x: -26, size: 9 },
    number: 7.4,
  },
  grid: {
    at: [-12.6, -38],
    across: 8.4,
    height: 8.2,
    names: { y: -40, size: 3.4 },
    length: { x: -32, size: 4.8 },
    number: 4.2,
  },
  words: { index: [-27.4, -45], length: [-38, -40], size: 3.2 },
  more: { right: [36.4, -40], below: [-34.6, 7] },
  program: {
    y: 13.6,
    line: 8.2,
    word: -38,
    test: [-29.5, 6],
    height: 7,
    size: 4.5,
    small: 3.4,
  },
  count: {
    at: [30, 23],
    size: 17,
    words: [
      [11, 29.4],
      [11, 34.6],
    ],
    word: 4.5,
  },
  note: { y: 44.4, size: 3.3, line: 4.3 },
};
