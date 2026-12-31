/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";
import type { Row } from "../../../math/table";
import type { TableId } from "./tables";

/** A place on a strip: from its left end, and how wide it is. */
export type Slot = readonly [from: number, width: number];

export interface Form {
  /** The way from the middle to the left and right end of all parts. */
  readonly half: number;
  /** The upper edge of the first row, and from there to the next row. */
  readonly top: number;
  readonly pitch: number;
  readonly tables: Readonly<Record<TableId, { readonly left: number; readonly row: Row<string> }>>;
  readonly name: { readonly up: number; readonly size: number };
  readonly head: number;
  /** The rows of a join stand in two columns. */
  readonly strips: {
    readonly left: number;
    readonly top: number;
    readonly pitch: number;
    readonly height: number;
    readonly width: number;
    readonly gap: number;
    readonly size: number;
    /** Where the four values of a row are. The two outer ones have a table alone, and the flight has the other two. */
    readonly slots: Readonly<Record<"language" | "id" | "code" | "city", Slot>>;
  };
  readonly count: { readonly y: number; readonly size: number; readonly word: number };
  /** The three lines with the size of each middle. */
  readonly bill: {
    readonly y: number;
    readonly pitch: number;
    readonly left: number;
    readonly step: number;
    /** The right end of the numbers of the answer. */
    readonly right: number;
    readonly size: number;
    readonly number: number;
    readonly height: number;
  };
  readonly note: { readonly y: number; readonly size: number };
  /** The width of a line between two rows. */
  readonly line: number;
}

type Sizes = readonly [word: number, count: number, data: number];
type Edges = Readonly<
  Record<string, readonly [x: number, anchor: "start" | "end", kind: 0 | 1 | 2]>
>;
const STYLES = ["value", "count", "data"] as const;

/** A row with its values. `edges`: the place of each value from the left end of the row. */
const rowOf = (
  [width, height, radius]: readonly [number, number, number],
  edges: Edges,
  sizes: Sizes,
): Row<string> => ({
  width,
  height,
  radius,
  columns: Object.entries(edges).map(([name, [x, anchor, kind]]) => ({
    name,
    x,
    anchor,
    style: STYLES[kind],
    size: sizes[kind],
    // The letters stand on one line, a little below the middle of the row.
    down: 0.31 * sizes[1],
    headUp: 1.2,
  })),
});

const HALF_WIDE = -CAPTION[0];
const WIDE_SIZES: Sizes = [4.3, 5.2, 2.9];
const TALL_SIZES: Sizes = [3.1, 3.7, 2.5];

export const WIDE: Form = {
  half: HALF_WIDE,
  top: -21.5,
  pitch: 7.4,
  tables: {
    speaks: {
      left: -HALF_WIDE,
      row: rowOf([26, 6.7, 3.3], { language: [2.2, "start", 0], id: [24.6, "end", 1] }, WIDE_SIZES),
    },
    flies: {
      left: -47.2,
      row: rowOf(
        [27.6, 6.7, 1],
        { id: [1.8, "start", 1], code: [9.5, "start", 0], day: [26, "end", 2] },
        WIDE_SIZES,
      ),
    },
    stops: {
      left: -11,
      row: rowOf([25.2, 6.7, 3.3], { code: [1.5, "start", 0], city: [23.6, "end", 0] }, WIDE_SIZES),
    },
  },
  name: { up: 5.2, size: 5.6 },
  head: 2.9,
  strips: {
    left: 17,
    top: -21.5,
    pitch: 4.9,
    height: 4.3,
    width: 31.9,
    gap: 0.98,
    size: 2.8,
    slots: { language: [0, 11.7], id: [11.7, 4.2], code: [15.9, 7.1], city: [23, 8.9] },
  },
  count: { y: -25.4, size: 8.6, word: 5.6 },
  bill: { y: 31, pitch: 4.8, left: -50, step: 4.6, right: 56, size: 3.56, number: 4.6, height: 3 },
  note: { y: 48.6, size: LABEL_STYLES.note.size },
  line: 0.45,
};

export const TALL: Form = {
  half: 38,
  top: -41,
  pitch: 5.2,
  tables: {
    speaks: {
      left: -38,
      row: rowOf([21, 4.7, 2.3], { language: [1.8, "start", 0], id: [19.8, "end", 1] }, TALL_SIZES),
    },
    flies: {
      left: -10,
      row: rowOf(
        [20.4, 4.7, 0.8],
        { id: [1.2, "start", 1], code: [7.2, "start", 0], day: [19.3, "end", 2] },
        TALL_SIZES,
      ),
    },
    stops: {
      left: 19.4,
      row: rowOf([18.6, 4.7, 2.3], { code: [1.2, "start", 0], city: [16.8, "end", 0] }, TALL_SIZES),
    },
  },
  name: { up: 4.6, size: 4.4 },
  head: 2.5,
  strips: {
    left: -38,
    top: -2.8,
    pitch: 3.8,
    height: 3.4,
    width: 37.4,
    gap: 1.2,
    size: 2.9,
    slots: { language: [0, 13.4], id: [13.4, 6.2], code: [19.6, 7.6], city: [27.2, 10.2] },
  },
  count: { y: -4.6, size: 6.4, word: 4.4 },
  bill: {
    y: 36.2,
    pitch: 3.5,
    left: -12.4,
    step: 2.1,
    right: 38,
    size: 2.9,
    number: 3.4,
    height: 2,
  },
  note: { y: 48.8, size: 3 },
  line: 0.4,
};
