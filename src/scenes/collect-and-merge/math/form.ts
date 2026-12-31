/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";
import type { LaneForm } from "../../../math/lanes";

export interface Form extends LaneForm {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  /** The room of all lines. The places of the lines are parts of its height. */
  readonly room: { readonly top: number; readonly height: number };
  readonly row: number;
  readonly number: number;
  /** 0: the name of a line is beside its rows. Else: how far it is above them. */
  readonly up: number;
  /** How far the ground of a page or of the memory goes above and below its rows. */
  readonly reach: number;
  /** A click area of a number has so many numbers. On a phone, one number alone is too narrow for a finger. */
  readonly together: number;
  readonly small: number;
  readonly count: { readonly y: number; readonly size: number };
  readonly note: number;
  /** The table with the ways to merge: the left ends of its two columns, and the sizes of its texts. */
  readonly ways: {
    readonly looks: number;
    readonly written: number;
    readonly number: number;
    readonly word: number;
  };
}

const HALF_WIDE = -CAPTION[0];
const LEFT_WIDE = -62.5;

export const WIDE: Form = {
  half: HALF_WIDE,
  left: LEFT_WIDE,
  step: (HALF_WIDE - LEFT_WIDE) / 24,
  room: { top: -28.4, height: 60.4 },
  row: 5.4,
  number: 4.2,
  up: 0,
  reach: 1,
  together: 1,
  small: LABEL_STYLES.note.size,
  count: { y: 42.4, size: LABEL_STYLES.title.size },
  note: 48.4,
  ways: { looks: -36, written: 12, number: 9, word: 4.4 },
};

export const TALL: Form = {
  half: 38,
  left: -38,
  step: 76 / 24,
  room: { top: -46, height: 76 },
  row: 4.8,
  number: 2.4,
  up: 1.3,
  reach: 0.4,
  together: 2,
  small: 3.1,
  count: { y: 40.6, size: 9 },
  note: 48.4,
  ways: { looks: -12, written: 19, number: 7.4, word: 3.1 },
};
