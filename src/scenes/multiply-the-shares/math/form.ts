/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

export interface Form {
  /** The left end of the notes and of the names of the languages. */
  readonly left: number;
  /** The upper left corner of the square, and the side of the place of one pilot at the start. */
  readonly corner: Place;
  readonly unit: number;
  readonly dot: number;
  /** The names of the bases stand above the square: the baselines of the name and of its count. */
  readonly above: { readonly name: number; readonly count: number };
  /** The count of a language ends here, from the left side of the square. */
  readonly beside: number;
  readonly label: number;
  /** The two conditions, with the shares at the right end. */
  readonly query: {
    readonly left: number;
    readonly right: number;
    readonly lines: readonly [number, number];
    readonly size: number;
  };
  /** The two numbers: the word, the number, and the small words below. */
  readonly guess: Count;
  readonly rows: Count;
  readonly sizes: { readonly word: number; readonly number: number; readonly small: number };
  readonly note: { readonly y: number; readonly size: number };
  readonly line: number;
}
export interface Count {
  readonly word: Place;
  readonly number: number;
  readonly small: number;
}

export const WIDE: Form = {
  left: CAPTION[0],
  corner: [-51.4, -19.6],
  unit: 6.3,
  dot: 0.98,
  above: { name: -26.4, count: -21.4 },
  beside: 2,
  label: 4.3,
  query: { left: 21, right: -CAPTION[0], lines: [-14.4, -6.6], size: 4.2 },
  guess: { word: [21, 14], number: 42, small: 19.4 },
  rows: { word: [21, 36], number: 42, small: 41.4 },
  sizes: { word: 6.2, number: 13, small: LABEL_STYLES.note.size },
  note: { y: 48.8, size: LABEL_STYLES.note.size },
  line: 0.45,
};

export const TALL: Form = {
  left: -38,
  corner: [-15, -39.6],
  unit: 5.3,
  dot: 0.86,
  above: { name: -45, count: -41 },
  beside: 1.4,
  label: 3.3,
  query: { left: -38, right: 38, lines: [21.4, 26.8], size: 3.7 },
  guess: { word: [-38, 37.6], number: -23.5, small: 42.6 },
  rows: { word: [3, 37.6], number: 15, small: 42.6 },
  sizes: { word: 4.6, number: 8.6, small: 2.9 },
  note: { y: 48.8, size: 2.95 },
  line: 0.4,
};
