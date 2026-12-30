/** The places and the sizes of the two forms of the picture. */
import type { BillForm } from "../../../math/disk/bill";
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";

export interface Form {
  /** The left end of the disk and of each bar, and their width. */
  readonly left: number;
  readonly width: number;
  readonly disk: {
    readonly y: number;
    readonly height: number;
    /** The first jump starts here, seen from the left end. */
    readonly start: number;
    /** The width of a block, and of a piece that has many blocks. */
    readonly block: number;
    readonly long: number;
    /** The highest point of a jump, above the disk. */
    readonly jump: number;
    /** The size of the numbers of the blocks. Null: the blocks are too small for a number. */
    readonly number: number | null;
  };
  readonly slot: BillForm;
  /** The same for three bars, one below the other. They take the place of the disk too. */
  readonly low: BillForm;
  /** The names stand here, on their baseline: two of them, or three without the disk. */
  readonly two: readonly [number, number];
  readonly three: readonly [number, number, number];
  /**
   * The short text: beside the disk (`y`), or without the disk (`below`). `line` is the way to its
   * second line. Null: it stands on one line.
   */
  readonly note: {
    readonly y: number;
    readonly below: number;
    readonly size: number;
    readonly line: number | null;
  };
  /** The large number at the end. */
  readonly answer: {
    readonly y: number;
    readonly size: number;
    readonly unit: number;
    /** The number takes at most this part of the width. */
    readonly room: number;
  };
}

const [left] = CAPTION;

const WIDE_SLOT: BillForm = {
  bar: 7,
  height: 8,
  sums: 16.4,
  name: LABEL_STYLES.name.size,
  radius: 1.6,
  sum: LABEL_STYLES.note.size,
  between: 6,
};

export const WIDE: Form = {
  left,
  width: -2 * left,
  disk: { y: -18.5, height: 12, start: 1.2, block: 5, long: 6.8, jump: 6.5, number: 3.3 },
  slot: WIDE_SLOT,
  low: { ...WIDE_SLOT, bar: 5.8, height: 6, sums: 13.8 },
  two: [3.4, 29.6],
  three: [-25, -1.2, 22.6],
  note: { y: -6.4, below: 46.4, size: LABEL_STYLES.note.size, line: null },
  answer: { y: 45, size: 28, unit: LABEL_STYLES.title.size, room: 0.7 },
};

const TALL_SLOT: BillForm = {
  bar: 6.4,
  height: 7.4,
  sums: 15.2,
  name: 5.3,
  radius: 1.4,
  sum: 3.2,
  between: 4,
};

export const TALL: Form = {
  left: -36.9,
  width: 73.8,
  disk: { y: -34, height: 13, start: 1.2, block: 2.6, long: 3.1, jump: 6, number: null },
  slot: TALL_SLOT,
  low: TALL_SLOT,
  two: [-9, 17],
  three: [-38, -12, 14],
  note: { y: 40.4, below: 40.4, size: 3.1, line: 5 },
  answer: { y: 34, size: 26, unit: 9, room: 0.7 },
};
