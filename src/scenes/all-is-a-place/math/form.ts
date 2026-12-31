/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

export interface Form {
  /** The names of the rows start here. */
  readonly left: number;
  /** The numbers: the upper left corner of the first one, their size, and the way to the next one. */
  readonly cells: {
    readonly at: Place;
    readonly size: readonly [width: number, height: number];
    readonly pitch: readonly [across: number, down: number];
    /** The way from a sheet to the next one. */
    readonly sheet: number;
  };
  /** The baselines of the names of the days and of the columns. */
  readonly heads: { readonly day: number; readonly column: number };
  readonly sizes: { readonly number: number; readonly day: number; readonly word: number };
  /** The large number, and its words. */
  readonly total: {
    readonly at: Place;
    readonly size: number;
    readonly anchor: "start" | "end";
    readonly words: Place;
    readonly small: number;
  };
  readonly note: { readonly at: Place; readonly size: number };
}

const [LEFT] = CAPTION;

export const WIDE: Form = {
  left: LEFT,
  cells: { at: [-65, -14], size: [11.6, 11.2], pitch: [12.2, 11.8], sheet: 41.4 },
  heads: { day: -23.4, column: -16.2 },
  sizes: { number: 6, day: 6, word: 3.6 },
  total: { at: [61, 14], size: 17, anchor: "start", words: [61.4, 20], small: 4 },
  note: { at: [LEFT, 47.4], size: LABEL_STYLES.note.size },
};

export const TALL: Form = {
  left: -38.5,
  cells: { at: [-28.6, -31], size: [6.25, 14], pitch: [6.7, 14.5], sheet: 23.3 },
  heads: { day: -40.6, column: -33.2 },
  sizes: { number: 4.2, day: 4.8, word: 2.9 },
  total: { at: [-26.6, 37.4], size: 8.4, anchor: "end", words: [-25, 37.4], small: 3.6 },
  note: { at: [-38.5, 43.6], size: 2.95 },
};
