/**
 * The places of the table and of its two parts, in the two forms of a picture: a
 * wide one, and a tall one for a phone. All numbers are in hundredths of the
 * picture height.
 *
 * The table stands in the middle of the picture. The column at which it is cut
 * is the last column of the pilots, beside the flights. After the cut, the pilots
 * are at the left and the flights are at the right.
 */
import { CAPTION, edgesOf, LABEL_STYLES, type LabelStyle, typeset } from "../drawing";
import { mix, mixAll } from "../motion";
import type { Column, Row } from "../table";
import { type AnyColumn, CHEN, PILOTS, type PilotColumn } from "./table";

/** The upper and the lower edge of a row. */
export type Span = readonly [top: number, bottom: number];

/** The sizes of the rows. If there are many rows, they are lower. */
export interface Rows {
  readonly pitch: number;
  readonly height: number;
  readonly radius: number;
  /** The size of the words in each column. A base is larger than a day, because the scenes talk about it. */
  readonly sizes: Readonly<Record<AnyColumn, number>>;
  /** From the middle of a row down to the baseline of all its words. */
  readonly down: number;
}

/** The width of a row, and the space before the first column, after it, and after the last column. */
interface Spaces {
  readonly width: number;
  readonly before: number;
  readonly between: number;
  readonly after: number;
}

export interface Form {
  readonly tall: boolean;
  /** The upper edge of the first row of the table, and of the flights. */
  readonly top: number;
  readonly open: Rows;
  readonly dense: Rows;
  /** The part of the pilots in the one table, and as a table of its own. */
  readonly pilots: { readonly whole: Spaces; readonly apart: Spaces };
  /** The flights beside the pilots, in one table. The line between two rows has room before the code. */
  readonly beside: { readonly code: number; readonly day: number; readonly width: number };
  /** The flights as a table of their own. The first column is the one at the cut. */
  readonly alone: {
    readonly key: number;
    readonly code: number;
    readonly day: number;
    readonly width: number;
  };
  /** After the cut: the left ends of the two parts, and the upper edge of the pilots. */
  readonly apart: { readonly pilots: number; readonly flights: number; readonly top: number };
  readonly headSize: number;
  readonly headUp: number;
  /** The names of the two parts: their size, and how far they are above the first row. */
  readonly name: { readonly size: number; readonly up: number };
  /** The width of a line, and the radius of the dots at its ends. */
  readonly line: readonly [bright: number, quiet: number];
  readonly dot: readonly [bright: number, quiet: number];
  /** How far the line between two rows of the table goes to the side. */
  readonly arc: number;
}

/** What a line between two rows needs of a form. */
export type LineForm = Pick<Form, "tall" | "line" | "dot">;

const sizesOf = (word: number, base: number, id: number, day: number): Rows["sizes"] => ({
  name: word,
  code: word,
  base,
  id,
  day,
});

export const WIDE: Form = {
  tall: false,
  top: -18,
  open: { pitch: 7.8, height: 7.2, radius: 3.6, sizes: sizesOf(5.11, 4, 6, 3.11), down: 1.96 },
  dense: { pitch: 6.4, height: 5.85, radius: 2.9, sizes: sizesOf(4.3, 3.4, 5, 2.8), down: 1.63 },
  pilots: {
    whole: { width: 57, before: 4, between: 9, after: 3.2 },
    apart: { width: 48, before: 3.6, between: 6.5, after: 2.6 },
  },
  beside: { code: 9, day: 25.5, width: 37 },
  alone: { key: 2.44, code: 16, day: 30.2, width: 40.67 },
  apart: { pilots: CAPTION[0], flights: 41.11, top: -9 },
  headSize: LABEL_STYLES.data.size,
  headUp: 2.22,
  name: { size: LABEL_STYLES.name.size, up: 6.67 },
  line: [0.44, 0.28],
  dot: [0.78, 0.56],
  arc: 4.6,
};

export const TALL: Form = {
  tall: true,
  top: -34,
  open: { pitch: 9, height: 8.4, radius: 3.4, sizes: sizesOf(3.7, 2.8, 4.4, 2.5), down: 1.44 },
  dense: { pitch: 7.5, height: 6.9, radius: 3, sizes: sizesOf(3.7, 2.8, 4.4, 2.5), down: 1.44 },
  pilots: {
    whole: { width: 33, before: 2, between: 3.6, after: 2 },
    apart: { width: 25, before: 1.5, between: 1.6, after: 1.4 },
  },
  beside: { code: 5.6, day: 17, width: 24 },
  alone: { key: 1.4, code: 10.3, day: 19.7, width: 26 },
  apart: { pilots: -38, flights: 13, top: -25 },
  headSize: 2.4,
  headUp: 1.7,
  name: { size: 5.4, up: 5.4 },
  line: [0.36, 0.25],
  dot: [0.64, 0.45],
  arc: 3,
};

/** The place of row `i` below the first one. */
export function spanOf(top: number, { pitch, height }: Rows, i: number): Span {
  return [top + i * pitch, top + i * pitch + height];
}

export const middleOf = ([top, bottom]: Span): number => (top + bottom) / 2;

export const mixSpans = (a: Span, b: Span, k: number): Span => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k),
];

const STYLES = {
  name: "value",
  base: "data",
  id: "count",
  code: "value",
  day: "data",
} as const satisfies Record<AnyColumn, LabelStyle>;

function columnAt<Name extends AnyColumn>(
  name: Name,
  x: number,
  { sizes, down }: Rows,
  { headUp }: Form,
): Column<Name> {
  return { name, x, anchor: "start", style: STYLES[name], size: sizes[name], down, headUp };
}

/** The width of the longest word in a column of the pilots. */
function widthOf(column: PilotColumn, rows: Rows): number {
  return Math.max(
    ...[...PILOTS, CHEN].map((pilot) => {
      const word = typeset("word", [0, 0], `${pilot[column]}`, "text", STYLES[column], {
        size: rows.sizes[column],
      });
      const [left, right] = edgesOf(word);
      return right - left;
    }),
  );
}

/** The columns of the pilots in the order in which the table is cut at this column: it is the last one. */
export function orderFor(column: PilotColumn): readonly [PilotColumn, PilotColumn, PilotColumn] {
  switch (column) {
    case "id":
      return ["name", "base", "id"];
    case "base":
      return ["name", "id", "base"];
    case "name":
      return ["base", "id", "name"];
  }
}

/** A row of the pilots, if the table is cut at this column. `apart` goes from 0, in the one table, to 1. */
export function pilotRow(
  form: Form,
  rows: Rows,
  column: PilotColumn,
  apart: number,
): Row<PilotColumn> {
  const { width, before, between, after } = mixAll(form.pilots.whole, form.pilots.apart, apart);
  const [first, second, last] = orderFor(column);
  return {
    width,
    height: rows.height,
    radius: rows.radius,
    columns: [
      columnAt(first, before, rows, form),
      columnAt(second, before + widthOf(first, rows) + between, rows, form),
      columnAt(last, width - after - widthOf(last, rows), rows, form),
    ],
  };
}

/** The left end of the table that is not cut. */
export const wholeLeft = ({ pilots, beside }: Form): number =>
  -(pilots.whole.width + beside.width) / 2;

/**
 * The part of the flights, and its left end. `own` goes from 0 to 1: the flights
 * make room for a copy of the column at the cut. `apart` goes from 0 to 1: the
 * flights leave the pilots.
 */
export function flightPart(
  form: Form,
  rows: Rows,
  column: PilotColumn,
  own: number,
  apart: number,
): { readonly left: number; readonly row: Row<AnyColumn> } {
  const { beside, alone, pilots } = form;
  const { key, code, day, width } = mixAll({ key: alone.key, ...beside }, alone, own);
  return {
    left: mix(wholeLeft(form) + pilots.whole.width, form.apart.flights, apart),
    row: {
      width,
      height: rows.height,
      radius: rows.radius,
      columns: [
        columnAt<AnyColumn>(column, key, rows, form),
        columnAt<AnyColumn>("code", code, rows, form),
        columnAt<AnyColumn>("day", day, rows, form),
      ],
    },
  };
}

/** The space before the letters of a cell. */
export const PAD = 2.2;

/** The place of a cell in a row that starts at `left`: from its column to the next one. */
export function cellOf<Name extends string>(
  { columns, width }: Row<Name>,
  column: Name,
  left: number,
  pad = PAD,
): readonly [from: number, to: number] {
  const i = columns.findIndex(({ name }) => name === column);
  const [here, next] = [columns[i], columns[i + 1]];
  const [first] = columns;
  const space = Math.min(first?.x ?? 0, pad);
  return [
    i <= 0 ? left : left + (here?.x ?? 0) - space,
    next === undefined ? left + width : left + next.x - space,
  ];
}
