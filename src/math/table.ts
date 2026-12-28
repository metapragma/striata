/**
 * The parts of a table in a flat drawing: the form of a row, its words, and the
 * names of the columns above the first row. A row can have more than one line of
 * text.
 *
 * Pure: no graphics, no DOM.
 */
import {
  inkOn,
  type Label,
  type LabelStyle,
  type Paint,
  type Place,
  shifted,
  typeset,
} from "./drawing";
import { mix } from "./motion";
import { roundedBox } from "./outline";

/** A column: where its text is in a row, and how it looks. */
export interface Column<Name extends string> {
  /** The name of the column in the table, and the key of its value in a row. */
  readonly name: Name;
  /** From the left end of the row to the letters: to their left end, or to their right end. */
  readonly x: number;
  readonly anchor: "start" | "end";
  readonly style: LabelStyle;
  readonly size: number;
  /** From the middle of the row down to the baseline of the text. */
  readonly down: number;
  /** From the upper edge of the first row up to the baseline of the name of the column. */
  readonly headUp: number;
}

/** The form of a row, and its columns from left to right. */
export interface Row<Name extends string> {
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  readonly columns: readonly Column<Name>[];
}

export function columnOf<Name extends string>({ columns }: Row<Name>, name: Name): Column<Name> {
  const column = columns.find((item) => item.name === name);
  if (column === undefined) {
    throw new Error(`The table has no column "${name}".`);
  }
  return column;
}

/** The parts of its radius that a round corner of a row has: the upper corners, and the lower ones. */
export type Corners = readonly [upper: number, lower: number];

/**
 * The outline of a row. `start` is its left end, in the middle of its height. At
 * `straight` the row has an upright side, for a row that has a second half there.
 */
export function rowOutline(
  start: Place,
  { width, height, radius }: Omit<Row<string>, "columns">,
  straight: "left" | "right" | "none" = "none",
  [upper, lower]: Corners = [1, 1],
): readonly Place[] {
  const [left, right] = [straight === "left" ? 0 : radius, straight === "right" ? 0 : radius];
  return roundedBox(
    shifted(start, width / 2, 0),
    [width, height],
    [upper * left, upper * right, lower * right, lower * left],
  );
}

/**
 * The corners of row `index` of `count` rows on their way to one closed table.
 * At `close` 1, only the corners of the whole table are round.
 */
export function cornersOf(index: number, count: number, close: number): Corners {
  return [index === 0 ? 1 : 1 - close, index === count - 1 ? 1 : 1 - close];
}

/** The words of a quiet row are a little weaker, and so is the small data of each row. */
const QUIET_WORDS = 0.94;
const DATA = { quiet: 0.87, bright: 0.9 } as const;

/**
 * The text of each column in one row. `start` is the left end of the row, in the
 * middle of its height. `light` is the light of the row: see `Surface`.
 */
export function cells<Name extends string>(
  key: string,
  columns: readonly Column<Name>[],
  row: Readonly<Record<Name, string | number>>,
  start: Place,
  light: number,
): readonly Label<"dark" | "text">[] {
  const tone = inkOn(light);
  const words = tone === "dark" ? 1 : QUIET_WORDS;
  const data = words * mix(DATA.quiet, DATA.bright, light);
  return columns.map(({ name, x, down, style, anchor, size }) =>
    typeset(`${key}-${name}`, shifted(start, x, down), `${row[name]}`, tone, style, {
      anchor,
      size,
      strength: style === "data" ? data : words,
    }),
  );
}

/** The names of the columns. `corner` is the upper left corner of the first row. */
export function heads<Tone extends string>(
  key: string,
  columns: readonly Column<string>[],
  corner: Place,
  tone: Paint<Tone>,
  more: { readonly size: number; readonly strength?: number },
): readonly Label<Tone>[] {
  return columns.map(({ name, x, headUp, anchor }) =>
    typeset(`${key}-${name}`, shifted(corner, x, -headUp), name, tone, "data", { anchor, ...more }),
  );
}
