/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  /** The upper left corner of the sheet when it has all its gaps. */
  readonly sheet: Place;
  /** The size of a cell. */
  readonly cell: readonly [width: number, height: number];
  /** The space between two blocks. */
  readonly gap: number;
  /** The space between the sheet and the names of its rows. */
  readonly beside: number;
  /** The size of the words in the cells and of the names beside them. */
  readonly data: number;
  readonly small: number;
  /** The upper left corners of the two parts with the numbers, and how far down their texts are. */
  readonly bills: { readonly across: Place; readonly down: Place };
  readonly bill: { readonly count: number; readonly waste: number; readonly size: number };
  readonly note: number;
}

export const WIDE: Form = {
  half: -CAPTION[0],
  sheet: [-74.4, -23.6],
  cell: [14, 4.9],
  gap: 1.2,
  beside: 1.4,
  data: LABEL_STYLES.data.size,
  small: LABEL_STYLES.note.size,
  bills: { across: [30, -15], down: [30, 16] },
  bill: { count: 14, waste: 20, size: LABEL_STYLES.title.size },
  note: 48.4,
};

export const TALL: Form = {
  half: 38,
  sheet: [-31, -44.7],
  cell: [11, 4.9],
  gap: 0.7,
  beside: 1.1,
  data: 2.9,
  small: 3.1,
  bills: { across: [-38, 23], down: [3, 23] },
  bill: { count: 10, waste: 15, size: 9 },
  note: 48.4,
};
