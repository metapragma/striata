/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

/** The place of a function type: two halves side by side. */
export interface TileForm {
  readonly at: Place;
  readonly size: readonly [width: number, height: number];
  /** The size of the words. */
  readonly words: number;
}

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  /** The one type at the start. */
  readonly near: TileForm;
  /** The first tile of the table, and the way to the next one. */
  readonly tile: TileForm;
  readonly next: readonly [right: number, down: number];
  /** The signs for "and so on": right of the first row, and below the first column. */
  readonly more: { readonly right: Place; readonly below: Place; readonly size: number };
  /** The code: the name of the function, and the middle of its first line. */
  readonly code: {
    readonly name: Place;
    readonly line: Place;
    readonly down: number;
    readonly size: readonly [width: number, height: number];
    readonly words: number;
  };
  /** The one type for all that fit, and the baseline of the words above it. */
  readonly large: TileForm;
  readonly above: Place;
  readonly small: number;
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

const LEFT = CAPTION[0];
const NOTE = LABEL_STYLES.note.size;
const VALUE = LABEL_STYLES.value.size;

export const WIDE: Form = {
  half: -LEFT,
  near: { at: [-36, -10], size: [72, 28], words: 14 },
  tile: { at: [LEFT, -25], size: [20.4, 12.6], words: 4.4 },
  next: [22.8, 15],
  more: { right: [10, -17.4], below: [LEFT + 10.2, 37.6], size: 5.6 },
  code: {
    name: [26, -20.5],
    line: [30, -12.4],
    down: 10.2,
    size: [50, 8.6],
    words: VALUE,
  },
  large: { at: [26, 22.6], size: [54, 17], words: 9.4 },
  above: [26, 19.6],
  small: NOTE,
  note: { y: 47.6, size: NOTE, line: null },
};

export const TALL: Form = {
  half: 38.4,
  near: { at: [-34, -26], size: [68, 26], words: 13 },
  tile: { at: [-38.4, -44], size: [17.2, 9.4], words: 3.5 },
  next: [18.9, 11],
  more: { right: [37.2, -38.6], below: [-29.8, 0.6], size: 4 },
  code: {
    name: [-38.4, 7.6],
    line: [-36, 13.6],
    down: 8.2,
    size: [32, 7],
    words: 4.4,
  },
  large: { at: [3.2, 15.4], size: [34, 14], words: 6.6 },
  above: [2.4, 12.6],
  small: 3.3,
  note: { y: 41.6, size: 3.3, line: 4.3 },
};
