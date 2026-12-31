/** The places of the picture, in its two forms. Time goes to the right, and each request has a row. */
import { type TextAt, textAt } from "../../../math/drawing";

export interface Form {
  /** The start and the end of the time. */
  readonly left: number;
  readonly right: number;
  readonly radius: number;
  readonly disk: {
    readonly top: number;
    readonly height: number;
    readonly name: TextAt;
    readonly load: TextAt;
    /** The words in a free place. */
    readonly free: { readonly size: number; readonly unit: string };
  };
  readonly rows: {
    readonly name: TextAt;
    readonly top: number;
    readonly pitch: number;
    readonly height: number;
  };
  /** The waiting of all requests together. */
  readonly waiting: TextAt;
  /** The times below the rows: the baseline, and the size. */
  readonly clock: { readonly y: number; readonly size: number };
  /** The bars for many requests. */
  readonly bars: {
    readonly name: TextAt;
    readonly note: TextAt;
    readonly top: number;
    readonly pitch: number;
    readonly height: number;
    /** The left end of the bars, and the length for one millisecond. */
    readonly left: number;
    readonly scale: number;
    readonly load: { readonly x: number; readonly size: number };
    readonly size: number;
  };
}

export const WIDE: Form = {
  left: -81.78,
  right: 81.78,
  radius: 1.2,
  disk: {
    top: -21.6,
    height: 9,
    name: textAt(-81.78, -24.4, 5.6),
    load: textAt(81.78, -24.4, 5.6, "end"),
    free: { size: 5, unit: " ms" },
  },
  rows: {
    name: textAt(-81.78, -5.6, 5.6),
    top: -3,
    pitch: 3.8,
    height: 2.9,
  },
  waiting: textAt(81.78, 6, 11, "end"),
  clock: { y: 47, size: 3.11 },
  bars: {
    name: textAt(-81.78, -17, 5.6),
    note: textAt(-81.78, 44, 3.56, "start", "note"),
    top: -8,
    pitch: 12,
    height: 8,
    left: -48,
    scale: 0.6,
    load: { x: -81.78, size: 6.6 },
    size: 6.6,
  },
};

export const TALL: Form = {
  left: -38.6,
  right: 38.6,
  radius: 0.9,
  disk: {
    top: -37,
    height: 8,
    name: textAt(-38.6, -39.6, 5),
    load: textAt(38.6, -39.6, 5, "end"),
    free: { size: 4.6, unit: "" },
  },
  rows: {
    name: textAt(-38.6, -21.4, 5),
    top: -18.6,
    pitch: 4.4,
    height: 3.4,
  },
  waiting: textAt(38.6, -9.6, 7.4, "end"),
  clock: { y: 40, size: 3.3 },
  bars: {
    name: textAt(-38.6, -30, 5),
    note: textAt(-38.6, 36, 3.5, "start", "note"),
    top: -22,
    pitch: 14,
    height: 8,
    left: -14.6,
    scale: 0.185,
    load: { x: -38.6, size: 5.4 },
    size: 5.4,
  },
};
