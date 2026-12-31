/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";

/** A row of tiles: its left end, the upper side of its tiles, and the width of its place. */
export interface RowForm {
  readonly left: number;
  readonly top: number;
  readonly width: number;
}
/** The two rows above are the lengths. The two rows below are the results. */
export const ROWS = ["first", "second", "result", "promised"] as const;
export type RowId = (typeof ROWS)[number];

export interface Form {
  /** The way from the middle to the left end of the note. */
  readonly half: number;
  readonly rows: Readonly<Record<RowId, RowForm>>;
  readonly tile: {
    /** From the left side of a tile to the left side of the next one. */
    readonly step: number;
    readonly size: readonly [width: number, height: number];
    readonly round: number;
  };
  /** The edge of the place around the tiles. */
  readonly edge: number;
  readonly cover: {
    readonly width: number;
    /** From here on it becomes weaker. At its right end, it is gone. */
    readonly fades: number;
    readonly word: number;
  };
  /** The sum that waits: the size of its words, and the space beside them. */
  readonly waits: { readonly word: number; readonly room: number };
  /** The numbers above the two lengths, and the plus between them. */
  readonly head: { readonly y: number; readonly size: number; readonly plus: number };
  readonly names: {
    /** The names of the two lengths stand after their numbers. */
    readonly lengths: readonly [first: string, second: string];
    readonly gap: number;
    readonly size: number;
    /** The names of the two rows below: beside them at the left, or above them at the right. */
    readonly below: "beside" | "above";
    readonly number: number;
    /** From a row to the baseline above it. */
    readonly up: number;
  };
  readonly machine: {
    /** From a tile to the edge of the machine. */
    readonly edge: number;
    /** From the tile to the word, and the height of the part with the word. */
    readonly down: number;
    readonly height: number;
    readonly word: number;
    readonly room: number;
  };
  readonly line: { readonly width: number; readonly gap: number };
  readonly pills: { readonly cover: PillForm; readonly looks: PillForm };
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

const NOTE = LABEL_STYLES.note.size;

export const WIDE: Form = {
  half: -CAPTION[0],
  rows: {
    first: { left: -47, top: -18.6, width: 51 },
    second: { left: 16, top: -18.6, width: 51 },
    result: { left: -47, top: 5.8, width: 114 },
    promised: { left: -47, top: 22.4, width: 114 },
  },
  tile: { step: 10.6, size: [9.8, 10.6], round: 2.2 },
  edge: 1.3,
  cover: { width: 29, fades: 11, word: 7.6 },
  waits: { word: 7, room: 4 },
  head: { y: -22.6, size: 8.4, plus: 10 },
  names: {
    lengths: ["first length", "second length"],
    gap: 2.4,
    size: NOTE,
    below: "beside",
    number: 7.6,
    up: 0,
  },
  machine: { edge: 1.5, down: 1.8, height: 8.6, word: 5.4, room: 3 },
  line: { width: 0.5, gap: 1.2 },
  pills: {
    cover: { at: [-81.8, 39.8], height: 7, room: 3.2, gap: 2, size: 4.8 },
    looks: { at: [8, 39.8], height: 7, room: 3.2, gap: 2, size: 4.8 },
  },
  note: { y: 48.4, size: NOTE, line: null },
};

export const TALL: Form = {
  half: 37.6,
  rows: {
    first: { left: -36.6, top: -37, width: 33 },
    second: { left: 4.4, top: -37, width: 32.6 },
    result: { left: -36.6, top: -7.4, width: 73.6 },
    promised: { left: -36.6, top: 12, width: 73.6 },
  },
  tile: { step: 7, size: [6.4, 9.6], round: 1.7 },
  edge: 1,
  cover: { width: 18.4, fades: 7, word: 6 },
  waits: { word: 5.4, room: 2.6 },
  head: { y: -41, size: 6.8, plus: 0.4 },
  names: {
    lengths: ["first", "second"],
    gap: 1.8,
    size: 3.3,
    below: "above",
    number: 6,
    up: 3.2,
  },
  machine: { edge: 1.1, down: 1.4, height: 7.6, word: 4.8, room: 2.2 },
  line: { width: 0.5, gap: 1.2 },
  pills: {
    cover: { at: [-37.6, 27.6], height: 7, room: 3, gap: 1.6, size: 4.5 },
    looks: { at: [-37.6, 35.7], height: 7, room: 3, gap: 1.6, size: 4.5 },
  },
  note: { y: 44, size: 3.3, line: 4.1 },
};
