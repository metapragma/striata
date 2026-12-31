/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";

export interface RowForm {
  /** The most height that a row has, with the space below it. */
  readonly most: number;
  /** The part of this height that the row fills. */
  readonly full: number;
  /** The space between the last row of a level and the first row of the next one. */
  readonly between: number;
}

export interface Form {
  /** The way from the middle to the end of a row, and to the edge of the picture. */
  readonly row: number;
  readonly half: number;
  /** The first and the last line of the area for the rows. */
  readonly top: number;
  readonly bottom: number;
  /** The first row, while it is alone. */
  readonly near: { readonly top: number; readonly height: number };
  /** One row for each question: each on its own page, and all questions of a level on one page. */
  readonly alone: RowForm;
  readonly together: RowForm;
  /** One row for each page. `between` is the space between two of them, for the height 1, but not less than `least`. */
  readonly bands: { readonly most: number; readonly between: number; readonly least: number };
  /** The space between a row and the edge of its page. */
  readonly margin: number;
  readonly sign: number;
  /** Where the number of the keys and the number of the pages stand. */
  readonly labels: "beside" | "above";
  readonly number: number;
  readonly small: number;
  /** The baseline of the name of the one key, from the lower edge of its page. */
  readonly found: number;
  readonly count: {
    readonly y: number;
    readonly size: number;
    /** The time for these pages. */
    readonly time: { readonly x: number; readonly anchor: "start" | "end" };
  };
  readonly note: number;
}

const NOTE = LABEL_STYLES.note.size;

export const WIDE: Form = {
  row: 51,
  half: -CAPTION[0],
  top: -24,
  bottom: 27.6,
  near: { top: -6, height: 14 },
  alone: { most: 2.9, full: 0.5, between: 3 },
  together: { most: 1.75, full: 0.7, between: 8 },
  bands: { most: 9.5, between: 1.1, least: 0 },
  margin: 1,
  sign: 0.45,
  labels: "beside",
  number: LABEL_STYLES.value.size,
  small: NOTE,
  found: 3.3,
  count: { y: 42.2, size: LABEL_STYLES.title.size, time: { x: -22, anchor: "start" } },
  note: 48.2,
};

export const TALL: Form = {
  row: 37,
  half: 38,
  top: -42.5,
  bottom: 28,
  near: { top: -14, height: 12 },
  alone: { most: 3.4, full: 0.5, between: 6.4 },
  together: { most: 2.2, full: 0.7, between: 12 },
  bands: { most: 9.5, between: 1.2, least: 6.2 },
  margin: 0.9,
  sign: 0.5,
  labels: "above",
  number: 4.1,
  small: 3.1,
  found: 3.8,
  count: { y: 42.4, size: 9, time: { x: 38, anchor: "end" } },
  note: 48.4,
};
