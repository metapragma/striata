/** The places and the sizes of the two forms of the picture. */
import type { BillForm } from "../../../math/disk/bill";
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";

export interface Form {
  /** The way from the middle to the outer edge of the picture. Both sides are equal. */
  readonly half: number;
  /** The list of the blocks that a question reads, at each outer edge. */
  readonly tile: { readonly width: number; readonly number: number };
  /** An index, beside this list. */
  readonly index: { readonly width: number; readonly space: number };
  readonly file: {
    /** The way from the middle to its edge. */
    readonly half: number;
    /** The numbers of the blocks stand in this space at the left. */
    readonly margin: number;
    readonly number: number;
    /** The places of the id and of the name in a row, seen from the left end of the row. */
    readonly id: number;
    readonly name: number;
  };
  /** The upper edge of the first row. */
  readonly top: number;
  readonly row: number;
  /** The space between two blocks. */
  readonly between: number;
  /** The size of the words in a row. */
  readonly text: number;
  /** The names above the parts of the picture. `kind` is the line above the name of an index. */
  readonly head: { readonly y: number; readonly kind: number; readonly size: number };
  readonly count: {
    readonly y: number;
    readonly size: number;
    readonly unit: number;
    /** What stands behind the number of the blocks in the file. */
    readonly whole: string;
  };
  readonly bill: BillForm;
  /** The baselines of the names of the bills. */
  readonly bills: readonly [number, number, number];
  /** The short text below the bills. `line` is the way to its second line; null: it stands on one line. */
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

const NOTE = LABEL_STYLES.note.size;

export const WIDE: Form = {
  half: -CAPTION[0],
  tile: { width: 7, number: 3.6 },
  index: { width: 15, space: 1.6 },
  file: { half: 21, margin: 10, number: LABEL_STYLES.count.size, id: 6.5, name: 11 },
  top: -20.6,
  row: 4.5,
  between: 1.2,
  text: LABEL_STYLES.data.size,
  head: { y: -23.2, kind: -27.6, size: NOTE },
  count: { y: 47, size: LABEL_STYLES.title.size, unit: NOTE, whole: "blocks in the whole file" },
  bill: {
    bar: 5.8,
    height: 6,
    sums: 13.8,
    name: LABEL_STYLES.name.size,
    radius: 1.6,
    sum: NOTE,
    between: 6,
  },
  bills: [-25, -1.2, 22.6],
  note: { y: 46.4, size: NOTE, line: null },
};

export const TALL: Form = {
  half: 38,
  tile: { width: 5, number: 3.2 },
  index: { width: 9, space: 0.9 },
  file: { half: 11.5, margin: 5.6, number: 5.4, id: 4.6, name: 6.4 },
  top: -40.8,
  row: 5.4,
  between: 1.4,
  text: 2.9,
  head: { y: -43.6, kind: -47.3, size: 3.1 },
  count: { y: 39, size: 9, unit: 3.1, whole: "in the file" },
  bill: { bar: 6.4, height: 7.4, sums: 15.2, name: 5.3, radius: 1.4, sum: 3.2, between: 4 },
  bills: [-38, -12, 14],
  note: { y: 40.4, size: 3.1, line: 5 },
};
