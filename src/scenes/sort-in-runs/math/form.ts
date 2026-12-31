/** The places and the sizes of the two forms of the picture. */
import type { BoxRow } from "../../../math/cards";
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";
import type { LaneForm } from "../../../math/lanes";

export interface Form extends LaneForm {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  /** The room of all lines. The places of the lines are parts of its height. */
  readonly room: { readonly top: number; readonly height: number };
  /** The height of a row, and the size of its number: in twelve lines, and in a few lines. */
  readonly row: readonly [twelve: number, few: number];
  readonly number: readonly [twelve: number, few: number];
  /** `up`: how far the name of a line is above its rows. 0: it is beside them. `pages`: the lines of the table have names. */
  readonly names: { readonly up: number; readonly pages: boolean };
  readonly small: number;
  readonly count: { readonly y: number; readonly size: number };
  /** The places of the memory: small boxes in a row, and the baseline and the end of their name. */
  readonly places: BoxRow & {
    readonly name: { readonly x: number; readonly y: number; readonly anchor: "start" | "end" };
  };
  /** A click area has so many rows. On a phone, one row alone is too narrow for a finger. */
  readonly together: number;
  readonly note: number;
}

const HALF_WIDE = -CAPTION[0];
const LEFT_WIDE = -62.5;

export const WIDE: Form = {
  half: HALF_WIDE,
  left: LEFT_WIDE,
  step: (HALF_WIDE - LEFT_WIDE) / 24,
  room: { top: -27.4, height: 58 },
  row: [3.9, 5.7],
  number: [3.4, 4.4],
  names: { up: 0, pages: true },
  small: LABEL_STYLES.note.size,
  count: { y: 42.4, size: LABEL_STYLES.title.size },
  places: {
    left: 22.6,
    top: 37.2,
    size: [4.2, 5.2],
    gap: 0.8,
    name: { x: 20.8, y: 41.05, anchor: "end" },
  },
  together: 1,
  note: 48.4,
};

export const TALL: Form = {
  half: 38,
  left: -38,
  step: 76 / 24,
  room: { top: -46.5, height: 64 },
  row: [4.2, 4.8],
  number: [2.4, 2.4],
  names: { up: 1.3, pages: false },
  small: 3.1,
  count: { y: 40.6, size: 9 },
  places: {
    left: -38,
    top: 24.6,
    size: [5.1, 5.1],
    gap: 1.33,
    name: { x: -38, y: 22.8, anchor: "start" },
  },
  together: 2,
  note: 48.4,
};
