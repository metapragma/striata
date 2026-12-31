/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

/** The small pictures of all functions or of all pairs. */
export interface SmallForm {
  /** The upper left corner of the first one. */
  readonly at: Place;
  readonly inRow: number;
  readonly step: Place;
  readonly size: readonly [width: number, height: number];
  /** From one dot to the next one, across and down. */
  readonly dots: Place;
  readonly radius: number;
}

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  /** The middle of each column while the count is there, and how far they are to the right without it. */
  readonly columns: readonly [number, number, number];
  readonly shift: number;
  readonly name: {
    readonly y: number;
    readonly size: readonly [width: number, height: number];
    readonly word: number;
    /** The size of a whole statement, and of one about a sum. */
    readonly statement: number;
    readonly sum: number;
  };
  /** The values start at this space from the left side of the name. The line to a value is there. */
  readonly gutter: number;
  /** The middle of the first value, and the way to the next one. */
  readonly own: ValueForm;
  readonly common: ValueForm;
  readonly line: { readonly in: number; readonly width: number };
  /** The count below the columns: the middle of its numbers, and their size. */
  readonly count: {
    readonly y: number;
    readonly size: number;
    /** The sign "=" and the left end of the result, and the word beside it. */
    readonly equal: Place;
    readonly result: Place;
    readonly large: number;
    /** The word: at this space beside the result, or at the left end below it. */
    readonly word: { readonly beside: number; readonly below: number; readonly size: number };
  };
  readonly small: SmallForm;
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

export interface ValueForm {
  readonly y: number;
  readonly step: number;
  readonly height: number;
  readonly word: number;
}

const NOTE = LABEL_STYLES.note.size;

export const WIDE: Form = {
  half: -CAPTION[0],
  columns: [-67, -33, 1],
  shift: 33,
  name: { y: -19.5, size: [29, 11.5], word: 7.2, statement: 5.6, sum: 4.6 },
  gutter: 8,
  own: { y: -3.5, step: 13, height: 10.4, word: 6.6 },
  common: { y: -5, step: 9.4, height: 7.8, word: 5.4 },
  line: { in: 3.4, width: 0.7 },
  count: {
    y: 36,
    size: 9,
    equal: [21.5, 36],
    result: [27.5, 36],
    large: 15,
    word: { beside: 3, below: 0, size: 7 },
  },
  small: {
    at: [33, -25],
    inRow: 4,
    step: [12.4, 16.6],
    size: [11, 14.6],
    dots: [3, 3.6],
    radius: 0.95,
  },
  note: { y: 47.6, size: NOTE, line: null },
};

export const TALL: Form = {
  half: 38,
  columns: [-26, 0, 26],
  shift: 0,
  name: { y: -43, size: [23.6, 8.6], word: 5.4, statement: 4.3, sum: 3.7 },
  gutter: 6.4,
  own: { y: -31, step: 9.6, height: 7.8, word: 5 },
  common: { y: -33, step: 7.4, height: 6.2, word: 4.4 },
  line: { in: 2.8, width: 0.6 },
  count: {
    y: 2,
    size: 7,
    equal: [-35, 20],
    result: [-31, 20],
    large: 13,
    word: { beside: 0, below: 10.6, size: 5 },
  },
  small: {
    at: [-11.6, 9],
    inRow: 4,
    step: [12.5, 9.2],
    size: [11.6, 8.4],
    dots: [3, 2.2],
    radius: 0.75,
  },
  note: { y: 40.4, size: 3.3, line: 4.3 },
};
