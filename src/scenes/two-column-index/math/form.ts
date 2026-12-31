/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  /** The left end of the first group. The last group ends at `half`. */
  readonly left: number;
  /** The space between two groups of the index, and between two rows. */
  readonly gap: number;
  readonly space: number;
  /** The rows of the table: each column is a day, and each line is an hour. */
  readonly table: { readonly top: number; readonly height: number };
  /** The rows of the index: one line, with the groups side by side. */
  readonly index: {
    readonly top: number;
    readonly height: number;
    /** The size of the second value on a row. null: there is no room for it. */
    readonly value: number | null;
  };
  /** The most height of a jump, and how far from the index the first one starts. */
  readonly jump: { readonly high: number; readonly before: number };
  /**
   * The baselines of the names: above the table, and of the groups below the index. `ends` is for
   * the second values, for example "10-12". null: each row has its own value.
   */
  readonly heads: {
    readonly above: number;
    readonly below: number;
    readonly ends: number | null;
  };
  readonly size: number;
  readonly small: number;
  /** The columns of the index: the first baseline, and the space to the second line. null: one line. */
  readonly name: { readonly y: number; readonly line: number | null };
  readonly count: { readonly y: number; readonly size: number };
  readonly note: number;
}

export const WIDE: Form = {
  half: -CAPTION[0],
  left: -64.5,
  gap: 2.4,
  space: 0.45,
  table: { top: -22, height: 30 },
  index: { top: 19.5, height: 8, value: 2.7 },
  jump: { high: 8, before: 6 },
  heads: { above: -24, below: 33, ends: null },
  size: LABEL_STYLES.note.size,
  small: LABEL_STYLES.note.size,
  name: { y: 22.8, line: 4 },
  count: { y: 42.4, size: LABEL_STYLES.title.size },
  note: 48.4,
};

export const TALL: Form = {
  half: 38,
  left: -31,
  gap: 1.4,
  space: 0.35,
  table: { top: -42, height: 38 },
  index: { top: 8, height: 12, value: null },
  jump: { high: 9, before: 5 },
  heads: { above: -44.2, below: 28.4, ends: 24.2 },
  size: 3.5,
  small: 3.1,
  name: { y: 33.6, line: null },
  count: { y: 43, size: 9 },
  note: 48.4,
};
