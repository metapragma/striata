/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";
import type { Side } from "./film";

export interface Form {
  /** The two indexes: a line for each entry. `name`, `value`: from the two ends of an entry to its texts. */
  readonly index: {
    readonly left: Readonly<Record<Side, number>>;
    readonly width: number;
    readonly top: number;
    readonly pitch: number;
    readonly height: number;
    readonly name: number;
    readonly value: number;
    /** The width of the mark behind a wrong value. */
    readonly mark: number;
  };
  /** The pages of the table, one below the other. `tile`: the width of the place with the number. */
  readonly table: {
    readonly left: number;
    readonly width: number;
    readonly top: number;
    readonly tile: number;
    readonly pitch: number;
    readonly height: number;
    readonly gap: number;
    /** The space around the rows of a page. */
    readonly pad: number;
    /** The left ends of the id and of the name in a row. */
    readonly id: number;
    readonly name: number;
    /** The upper end of a row that waits. */
    readonly waits: number;
  };
  readonly tree: {
    readonly left: number;
    readonly width: number;
    readonly sign: Place;
    /** The size of the place of a page number between two signs. */
    readonly way: Place;
  };
  /** The baselines of the names of the lists, and of their columns. */
  readonly heads: {
    readonly name: number;
    readonly columns: number;
    /** The names of the two indexes. */
    readonly index: Readonly<Record<Side, string>>;
  };
  /** The numbers below the indexes. `words`: from the baseline of a number to its words, or beside it. */
  readonly counts: {
    readonly wrong: number;
    readonly reads: number;
    readonly large: number;
    readonly small: number;
    readonly below: number | null;
  };
  readonly wire: { readonly quiet: number; readonly bright: number };
  readonly chips: PillForm & { readonly name: Place };
  readonly sizes: {
    readonly entry: number;
    readonly row: number;
    readonly page: number;
    readonly sign: number;
    readonly way: number;
    readonly head: number;
    readonly column: number;
  };
  readonly note: { readonly at: Place; readonly size: number };
}

const NOTE = LABEL_STYLES.note.size;
const [LEFT] = CAPTION;

export const WIDE: Form = {
  index: {
    left: { page: LEFT, id: -LEFT - 26 },
    width: 26,
    top: -19.5,
    pitch: 5.6,
    height: 4.9,
    name: 1.6,
    value: 2.2,
    mark: 6.4,
  },
  table: {
    left: -35.78,
    width: 36,
    top: -19.5,
    tile: 7.6,
    pitch: 3.95,
    height: 3.55,
    gap: 1.9,
    pad: 0.4,
    id: 1.4,
    name: 8.6,
    waits: 36.4,
  },
  tree: { left: 17.22, width: 14, sign: [9, 4.2], way: [11.6, 4.6] },
  heads: {
    name: -25.7,
    columns: -21.4,
    index: { page: "index with pages", id: "index with ids" },
  },
  counts: { wrong: 32.8, reads: 40.6, large: 7, small: 3.1, below: null },
  wire: { quiet: 0.25, bright: 0.5 },
  chips: { at: [-23, 39.4], name: [-35.78, 39.4], height: 4.9, room: 2, gap: 1.6, size: 3.5 },
  sizes: { entry: 3.9, row: 3.1, page: 6.4, sign: 3.3, way: 3, head: 4.3, column: 2.7 },
  note: { at: [LEFT, 48.4], size: NOTE },
};

export const TALL: Form = {
  index: {
    left: { page: -38.5, id: 22.5 },
    width: 16,
    top: -39.5,
    pitch: 5.9,
    height: 5,
    name: 1,
    value: 1.3,
    mark: 4.4,
  },
  table: {
    left: -16.5,
    width: 20,
    top: -39.5,
    tile: 4.6,
    pitch: 4.6,
    height: 4.1,
    gap: 2,
    pad: 0.35,
    id: 0.7,
    name: 4.8,
    waits: 21.5,
  },
  tree: { left: 8.3, width: 9.4, sign: [7, 4], way: [8.6, 4.4] },
  heads: { name: -46.4, columns: -42, index: { page: "index: pages", id: "index: ids" } },
  counts: { wrong: 15.5, reads: 28, large: 7, small: 2.55, below: 4.2 },
  wire: { quiet: 0.2, bright: 0.45 },
  chips: { at: [-24, 41.2], name: [-38, 41.2], height: 4.6, room: 1.6, gap: 1.2, size: 3.2 },
  sizes: { entry: 3.2, row: 2.9, page: 4.6, sign: 3, way: 2.5, head: 2.85, column: 2.5 },
  note: { at: [-38, 48.8], size: 2.95 },
};
