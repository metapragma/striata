/** The places of the picture, in its two forms: the trainees at the left, their lines, and the teachers. */
import { type TextAt, textAt } from "../../../math/drawing";
import { HALF } from "../../../math/parts";
import type { Column, Row } from "../../../math/table";

export interface Form {
  /** The upper edge of the first row of each table. */
  readonly top: number;
  /** From row to row, for the trainees and for the lines. The teachers have two times this distance. */
  readonly pitch: number;
  /** The height for the rows of the lines. If there are too many for it, all of them are smaller. */
  readonly room: number;
  readonly trainees: { readonly left: number; readonly row: Row<"id" | "name"> };
  readonly teachers: { readonly left: number; readonly row: Row<"id" | "name"> };
  /** How far the table of the lines goes away from a new column. */
  readonly aside: number;
  /** The width of a cell with one id, and the size of the id. */
  readonly cell: { readonly width: number; readonly size: number };
  readonly names: {
    readonly trainee: TextAt;
    readonly teaches: TextAt;
    readonly teacher: TextAt;
  };
  /** `apart`: how far the two words above the rows of the lines go away from each other. */
  readonly heads: { readonly up: number; readonly size: number; readonly apart: number };
}

const columns = (
  id: number,
  name: number,
  size: number,
  headUp: number,
): readonly Column<"id" | "name">[] =>
  (
    [
      ["id", id],
      ["name", name],
    ] as const
  ).map(([key, x]) => ({
    name: key,
    x,
    anchor: "start",
    style: "value",
    size,
    down: HALF * size,
    headUp,
  }));

export const WIDE: Form = {
  top: -17,
  pitch: 9.4,
  room: 65,
  trainees: {
    left: -81.78,
    row: { width: 38, height: 8.6, radius: 4.3, columns: columns(4.6, 13, 5.8, 2.2) },
  },
  teachers: {
    left: 43.78,
    row: { width: 38, height: 8.6, radius: 4.3, columns: columns(4.6, 16, 5.8, 2.2) },
  },
  aside: 0,
  cell: { width: 13, size: 5.8 },
  names: {
    trainee: textAt(-81.78, -23.6, 6.89),
    teaches: textAt(-13, -23.6, 6.89),
    teacher: textAt(43.78, -23.6, 6.89),
  },
  heads: { up: 2.2, size: 3.11, apart: 0 },
};

export const TALL: Form = {
  top: -32,
  pitch: 11,
  room: 80,
  trainees: {
    left: -38.6,
    row: { width: 19.4, height: 10, radius: 3.6, columns: columns(2.2, 6.8, 4.6, 1.8) },
  },
  teachers: {
    left: 18.4,
    row: { width: 20.2, height: 10, radius: 3.6, columns: columns(2, 8.2, 4.6, 1.8) },
  },
  aside: 3,
  cell: { width: 8.8, size: 4.6 },
  names: {
    trainee: textAt(-38.6, -38.4, 5.2),
    teaches: textAt(-8.8, -38.4, 5.2),
    teacher: textAt(18.4, -38.4, 5.2),
  },
  heads: { up: 1.8, size: 2.5, apart: 0.3 },
};
