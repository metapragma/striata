/** The places of the picture: the line of prices, and below it the row of times. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { ArrowForm } from "../../../math/outline";
import type { PillForm } from "../../../math/parts";

export interface Form {
  readonly line: {
    /** The middle of the price 0, and the way from one price to the next one. */
    readonly zero: number;
    readonly step: number;
    /** The two ends of the line. */
    readonly ends: readonly [left: number, right: number];
    readonly y: number;
    readonly width: number;
  };
  /** The heights around the line. A row is a part of its lock, and a lock is a part of the band of the range. */
  readonly high: { readonly row: number; readonly lock: number };
  /** The width of a row, as a part of the way to the next price. */
  readonly wide: number;
  readonly band: { readonly top: number; readonly low: number; readonly word: number };
  /** The middle of the words above the open part of the range. */
  readonly open: number;
  readonly radius: number;
  readonly names: { readonly y: number; readonly size: number };
  /** The number in a row that Ada has counted. */
  readonly rank: number;
  readonly book: {
    /** The middle of the name, of the row while it waits, and of the answer of the next row. */
    readonly name: number;
    readonly waits: number;
    readonly answer: number;
    readonly size: number;
    readonly arrow: ArrowForm;
    readonly stem: number;
  };
  readonly times: {
    readonly left: number;
    readonly card: readonly [width: number, height: number];
    readonly gap: number;
    /** The middle of the clock, and of the cards. */
    readonly clock: number;
    readonly y: number;
    /** The middle of the small words and of the large ones, from the middle of a card. */
    readonly words: readonly [small: number, large: number];
    readonly sizes: readonly [small: number, large: number];
  };
  readonly pills: PillForm;
  readonly note: Place;
}

const { value, note } = LABEL_STYLES;

export const WIDE: Form = {
  line: { zero: -93.1, step: 6.4, ends: [CAPTION[0], -CAPTION[0]], y: -1.5, width: 0.45 },
  high: { row: 8.8, lock: 17 },
  wide: 0.64,
  band: { top: -12, low: 19, word: 15.6 },
  open: -15.4,
  radius: 1.2,
  names: { y: 10.4, size: 5 },
  rank: 5,
  book: {
    name: -26.4,
    waits: -17.6,
    answer: -22.6,
    size: 5,
    arrow: { width: 1.1, head: [2.4, 3.6] },
    stem: 0.7,
  },
  times: {
    left: CAPTION[0],
    card: [22, 10.4],
    gap: 1,
    clock: 24.4,
    y: 32.4,
    words: [-2.7, 1.8],
    sizes: [3.2, 5.2],
  },
  pills: { at: [CAPTION[0], 45], height: 8, room: 5, gap: 3, size: value.size },
  note: [CAPTION[0], 46.4],
};

export const TALL: Form = {
  line: { zero: -41.6, step: 2.85, ends: [-38.4, 38.4], y: -12, width: 0.4 },
  high: { row: 8.8, lock: 17 },
  wide: 0.72,
  band: { top: -22, low: 9.6, word: 5.8 },
  open: -25,
  radius: 0.9,
  names: { y: -0.6, size: 3.7 },
  rank: 3.4,
  book: {
    name: -42,
    waits: -31,
    answer: -36.6,
    size: 3.9,
    arrow: { width: 0.9, head: [2, 3] },
    stem: 0.6,
  },
  times: {
    left: -38.4,
    card: [18.6, 11],
    gap: 0.8,
    clock: 17,
    y: 25.6,
    words: [-2.8, 1.8],
    sizes: [3.1, 5],
  },
  pills: { at: [-38.4, 43.4], height: 7, room: 2.6, gap: 1.6, size: 3.8 },
  note: [-38.4, 43.4 + note.size * 0.3],
};
