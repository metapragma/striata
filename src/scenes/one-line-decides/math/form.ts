/** The places of the picture, in the wide form and in the form for a phone. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { LineForm, PageForm } from "../../../math/recovery/parts";

type ByPage<T> = { readonly shop: T; readonly web: T };

/** A disk: a room with three places for the lines of the log, and two pages. All places are from its middle. */
export interface DiskForm {
  readonly size: readonly [width: number, height: number];
  readonly line: LineForm;
  readonly lines: readonly Place[];
  readonly page: PageForm;
  readonly pages: ByPage<Place>;
}

/** A column of the table: its middle and its width. */
export interface ColumnForm {
  readonly x: number;
  readonly width: number;
}

export interface Form {
  readonly large: { readonly at: Place; readonly disk: DiskForm };
  readonly name: { readonly at: Place; readonly size: number };
  readonly small: DiskForm;
  /** The middle of the two disks of the question, and of the result of each of them. */
  readonly early: { readonly at: Place; readonly result: Place };
  readonly late: { readonly at: Place; readonly result: Place };
  readonly resultSize: number;
  /** From the result to its small label. */
  readonly after: {
    readonly from: Place;
    readonly size: number;
    readonly anchor: "start" | "middle";
  };
  /** The words in the place of a line that is not there. */
  readonly noLine: number;
  readonly table: {
    /** Each crash place is a row. The top of the first row, and the height of each row. */
    readonly top: number;
    readonly cell: number;
    /** A row starts with the last line before the crash. `lineDown` goes from the top of the row to its middle. */
    readonly line: LineForm;
    readonly lineX: number;
    readonly lineDown: number;
    /** The word "crash" comes after the line. `down` goes from the top of the row to its middle. */
    readonly mark: { readonly x: number; readonly down: number; readonly size: number };
    readonly pages: ByPage<ColumnForm>;
    readonly results: ByPage<ColumnForm>;
    readonly numberSize: number;
    /** The names above the table: first the parts, then the pages. */
    readonly heads: {
      readonly y: number;
      readonly size: number;
      readonly log: Place;
      readonly nameY: number;
      readonly nameSize: number;
      readonly words: { readonly log: string; readonly pages: string; readonly results: string };
    };
    /** The words "all old" and "all new". */
    readonly manySize: number;
  };
  readonly notes: { readonly at: Place; readonly size: number };
}

const { name, note } = LABEL_STYLES;
const LEFT = CAPTION[0];

export const WIDE: Form = {
  large: {
    at: [16.25, 8],
    disk: {
      size: [136.5, 62],
      line: { width: 72, height: 13.4, nameSize: note.size, size: 7.4, pad: 5.6 },
      lines: [
        [-19.75, -18.5],
        [-19.75, 0],
        [-19.75, 18.5],
      ],
      page: {
        width: 27,
        height: 21.8,
        nameSize: note.size,
        nameUp: 6.2,
        numberDown: 2.6,
        numberSize: 10.4,
      },
      pages: { shop: [42.25, -13.4], web: [42.25, 13.4] },
    },
  },
  name: { at: [LEFT, 8], size: name.size },
  small: {
    size: [80, 48],
    line: { width: 49, height: 10, nameSize: 3.1, size: 4.7, pad: 3.5 },
    lines: [
      [-11.9, -13.4],
      [-11.9, 0],
      [-11.9, 13.4],
    ],
    page: {
      width: 18,
      height: 18.4,
      nameSize: 3.1,
      nameUp: 5.4,
      numberDown: 2.2,
      numberSize: 8.6,
    },
    pages: { shop: [26.8, -11.2], web: [26.8, 11.2] },
  },
  early: { at: [-41.78, 0], result: [-41.78, 39.4] },
  late: { at: [44.5, 0], result: [44.5, 39.4] },
  resultSize: 12,
  after: { from: [0, -9.6], size: note.size, anchor: "middle" },
  noLine: 3.6,
  table: {
    top: -19.4,
    cell: 15.6,
    line: { width: 50, height: 11, nameSize: 3.1, size: 4.8, pad: 3.6 },
    lineX: LEFT + 25,
    lineDown: 7.8,
    mark: { x: LEFT + 53, down: 7.8, size: note.size },
    pages: { shop: { x: 7, width: 19 }, web: { x: 27, width: 19 } },
    results: { shop: { x: 54.28, width: 18 }, web: { x: 73.28, width: 18 } },
    numberSize: 9,
    heads: {
      y: -28,
      size: note.size,
      log: [LEFT, -28],
      nameY: -22.8,
      nameSize: 3.1,
      words: { log: "log on the disk", pages: "pages on the disk", results: "after the repair" },
    },
    manySize: 8,
  },
  notes: { at: [LEFT, 46.4], size: note.size },
};

export const TALL: Form = {
  large: {
    at: [0, 2],
    disk: {
      size: [77, 64],
      line: { width: 48.5, height: 10.4, nameSize: 2.9, size: 4.8, pad: 3.4 },
      lines: [
        [-10.75, -18],
        [-10.75, 0],
        [-10.75, 18],
      ],
      page: {
        width: 19,
        height: 19,
        nameSize: 2.9,
        nameUp: 5.6,
        numberDown: 2.2,
        numberSize: 8.6,
      },
      pages: { shop: [25.6, -12], web: [25.6, 12] },
    },
  },
  name: { at: [-38, -34.4], size: 5.4 },
  small: {
    size: [77, 35],
    line: { width: 45, height: 8.6, nameSize: 2.9, size: 4.4, pad: 3 },
    lines: [
      [-12, -10.4],
      [-12, 0],
      [-12, 10.4],
    ],
    page: {
      width: 18,
      height: 15.4,
      nameSize: 2.9,
      nameUp: 4.7,
      numberDown: 1.8,
      numberSize: 7,
    },
    pages: { shop: [24, -8.2], web: [24, 8.2] },
  },
  early: { at: [0, -30.5], result: [8, -7.2] },
  late: { at: [0, 18], result: [8, 41.3] },
  resultSize: 8.6,
  after: { from: [-46, 0.6], size: 2.9, anchor: "start" },
  noLine: 2.9,
  table: {
    top: -36.4,
    cell: 19.2,
    line: { width: 34.8, height: 9, nameSize: 2.8, size: 3.25, pad: 2 },
    lineX: -20.6,
    lineDown: 5.6,
    mark: { x: -36, down: 14.2, size: 2.9 },
    pages: { shop: { x: 2.7, width: 9.2 }, web: { x: 12.8, width: 9.2 } },
    results: { shop: { x: 25, width: 9 }, web: { x: 35, width: 9 } },
    numberSize: 5.4,
    heads: {
      y: -45.8,
      size: 2.8,
      log: [-38, -45.8],
      nameY: -40.2,
      nameSize: 2.8,
      words: { log: "log on the disk", pages: "pages", results: "repaired" },
    },
    manySize: 4.6,
  },
  notes: { at: [-38, 46.5], size: 3.1 },
};
