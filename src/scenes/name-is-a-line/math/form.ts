/** The places of the picture, in the wide form and in the form for a phone. */
import { CAPTION, LABEL_STYLES, type LabelStyle, type Place } from "../../../math/drawing";
import { HALF } from "../../../math/parts";
import type { Column } from "../../../math/table";
import type { Tile } from "../../../math/tile";
import type { FileId, Holder } from "./story";

export type RowColumn = "name" | "number";
export type CardColumn = "number" | "text";

export interface Form {
  /** The upper left corner of each row. The shortcut comes at the place of the first row. */
  readonly rows: Readonly<Record<Holder, Place>>;
  readonly row: Omit<Tile<RowColumn>, "at">;
  /** The upper left corner of each file at its own place. */
  readonly cards: Readonly<Record<FileId, Place>>;
  readonly card: Omit<Tile<CardColumn>, "at">;
  /** A file that lies beside its name, as a part of the row. */
  readonly beside: Omit<Tile<CardColumn>, "at">;
  /** The left end of the baseline of a title. */
  readonly titles: { readonly ada: Place; readonly ben: Place; readonly files: Place };
  readonly titleSize: number;
  /** From the baseline of the name of a column to the upper edge of the first row. */
  readonly headUp: number;
  readonly headSize: number;
  /** The way of the shortcut: down from its file, along the lane, and down to the name. */
  readonly path: { readonly from: number; readonly lane: number; readonly to: number };
  /** The number of the lines, with its word. */
  readonly count: {
    readonly at: Place;
    readonly size: number;
    readonly word: Place;
    readonly wordSize: number;
  };
  readonly note: { readonly at: Place; readonly size: number };
}

const column = <Name extends string>(
  name: Name,
  x: number,
  style: LabelStyle,
  size: number,
  down = HALF * size,
  anchor: "start" | "end" = "start",
): Column<Name> => ({ name, x, anchor, style, size, down, headUp: 0 });

const LEFT = CAPTION[0];
const ROW = { width: 48, height: 9.5, radius: 4.75 };
const ROW_GAP = 0.5;
const rowsFrom = (left: number, top: number, height: number) => ({
  list: [left, top] as Place,
  quick: [left, top] as Place,
  plan: [left, top + height + ROW_GAP] as Place,
});

export const WIDE: Form = {
  rows: {
    ...rowsFrom(LEFT, -17.5, ROW.height),
    trip: [LEFT, 18],
    program: [LEFT, 32],
  },
  row: {
    size: [ROW.width, ROW.height],
    radii: [ROW.radius, 0, 0, ROW.radius],
    columns: [
      column("name", 5, "value", 6),
      column("number", ROW.width - 3.5, "count", 7.33, HALF * 7.33, "end"),
    ],
  },
  cards: { 4: [16, -19], 7: [16, 14], 9: [16, -19] },
  card: {
    size: [48, 12.5],
    radii: [0, 5, 5, 0],
    columns: [column("number", 3.5, "count", 8.6), column("text", 13, "value", 6)],
  },
  beside: {
    size: [48, ROW.height],
    radii: [0, ROW.radius, ROW.radius, 0],
    columns: [column("number", 3.5, "count", 8.6), column("text", 5, "value", 6)],
  },
  titles: { ada: [LEFT, -23.5], ben: [LEFT, 12], files: [16, -23.5] },
  titleSize: LABEL_STYLES.name.size,
  headUp: 2,
  headSize: LABEL_STYLES.data.size,
  path: { from: 21, lane: 5.2, to: -62 },
  count: { at: [69, 24.5], size: 14, word: [78, 24.5], wordSize: 5.5 },
  note: { at: [LEFT, 47.6], size: LABEL_STYLES.note.size },
};

const PHONE = { left: -38.5, width: 31, height: 9.5, right: 6.5, card: 32 };
export const TALL: Form = {
  rows: {
    ...rowsFrom(PHONE.left, -33.5, PHONE.height),
    trip: [PHONE.left, 7],
    program: [PHONE.left, 23],
  },
  row: {
    size: [PHONE.width, PHONE.height],
    radii: [ROW.radius, 0, 0, ROW.radius],
    columns: [
      column("name", 4, "value", 5),
      column("number", PHONE.width - 2.6, "count", 6.6, HALF * 6.6, "end"),
    ],
  },
  cards: { 4: [PHONE.right, -37], 7: [PHONE.right, 5], 9: [PHONE.right, -37] },
  card: {
    size: [PHONE.card, 16.5],
    radii: [0, 4.5, 4.5, 0],
    columns: [column("number", 3, "count", 7.6, -0.6), column("text", 3, "value", 4.9, 5.6)],
  },
  beside: {
    size: [PHONE.card, PHONE.height],
    radii: [0, ROW.radius, ROW.radius, 0],
    columns: [column("number", 3, "count", 7.6, -0.6), column("text", 3, "value", 4.9)],
  },
  titles: { ada: [PHONE.left, -40.5], ben: [PHONE.left, 0.5], files: [PHONE.right, -40.5] },
  titleSize: 6.6,
  headUp: 2,
  headSize: 3.1,
  path: { from: 12, lane: -8.6, to: -24 },
  count: { at: [PHONE.right + 3, 36], size: 15, word: [PHONE.right + 13, 36], wordSize: 6 },
  note: { at: [PHONE.left, 45], size: 3.2 },
};
