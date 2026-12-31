/** The places of the picture, in its two forms: the list at the left, and the table of flights at the right. */
import { type TextAt, textAt } from "../../../math/drawing";
import { HALF } from "../../../math/parts";
import type { Column, Row } from "../../../math/table";

/** The rows of the list: far from each other, or close together. */
export interface Rows {
  readonly pitch: number;
  readonly height: number;
  readonly size: number;
}

export interface Form {
  readonly list: {
    readonly left: number;
    readonly width: number;
    readonly radius: number;
    /** From the left end of a row to its word. */
    readonly word: number;
    /** The upper edge of the start, and of the first city in the list. */
    readonly start: number;
    readonly top: number;
    readonly open: Rows;
    readonly dense: Rows;
    /** The number of the round: its left end beside the row, or in the row, and its size. */
    readonly round: { readonly x: number; readonly inside: number; readonly size: number };
    /** How far a line between two equal cities goes to the left. */
    readonly arc: number;
  };
  readonly flights: {
    readonly name: TextAt;
    readonly left: number;
    readonly top: number;
    readonly pitch: number;
    readonly row: Row<"from" | "to">;
  };
  readonly heads: { readonly up: number; readonly size: number };
  readonly answer: { readonly number: TextAt; readonly word: TextAt };
}

const column = (
  name: "from" | "to",
  x: number,
  size: number,
  up: number,
): Column<"from" | "to"> => ({
  name,
  x,
  anchor: "start",
  style: "value",
  size,
  down: HALF * size,
  headUp: up,
});

export const WIDE: Form = {
  list: {
    left: -72,
    width: 30,
    radius: 3.6,
    word: 4,
    start: -18,
    top: -3,
    open: { pitch: 7.8, height: 7.2, size: 5.11 },
    dense: { pitch: 3.65, height: 3.35, size: 2.88 },
    round: { x: -81.78, inside: -47, size: 3.56 },
    arc: 4.6,
  },
  flights: {
    name: textAt(-6, -24.4, 6.89),
    left: -8,
    top: -18,
    pitch: 7.8,
    row: {
      width: 44,
      height: 7.2,
      radius: 3.6,
      columns: [column("from", 4, 5.11, 2.2), column("to", 24, 5.11, 2.2)],
    },
  },
  heads: { up: 2.2, size: 3.11 },
  answer: { number: textAt(81.78, 14, 40, "end", "giant"), word: textAt(81.78, 25, 8, "end") },
};

export const TALL: Form = {
  list: {
    left: -31.6,
    width: 19.4,
    radius: 3,
    word: 2.2,
    start: -33.4,
    top: -20,
    open: { pitch: 7.6, height: 7, size: 4.6 },
    dense: { pitch: 4.1, height: 3.75, size: 3.2 },
    round: { x: -38.6, inside: -15.6, size: 3.2 },
    arc: 3,
  },
  flights: {
    name: textAt(8, -40, 5.4),
    left: 5.4,
    top: -33.4,
    pitch: 7.6,
    row: {
      width: 33.2,
      height: 7,
      radius: 3,
      columns: [column("from", 2.6, 4.6, 1.8), column("to", 17.6, 4.6, 1.8)],
    },
  },
  heads: { up: 1.8, size: 2.9 },
  answer: { number: textAt(8, 42, 12, "start"), word: textAt(16, 42, 6) },
};
