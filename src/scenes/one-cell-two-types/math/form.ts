/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import type { Column } from "./film";

export interface Form extends NoteForm {
  /** The middle of each line: its code, its type and its list are in one row. */
  readonly rows: readonly [number, number, number];
  readonly height: number;
  /** The middle and the width of each column. */
  readonly column: Readonly<Record<Column, readonly [middle: number, width: number]>>;
  /** How much smaller a type in the one X is, at each side. */
  readonly inside: number;
  /** The tile of a value on its way. */
  readonly value: number;
  /** The baseline of the names of the columns, and of the words below them. */
  readonly head: number;
  readonly says: number;
  readonly size: {
    readonly code: number;
    readonly type: number;
    readonly small: number;
    readonly head: number;
    readonly say: number;
  };
  readonly line: number;
  readonly answer: number;
  readonly pills: PillForm;
}

const LEFT = CAPTION[0];
export const WIDE: Form = {
  half: -LEFT,
  rows: [-12.6, 4.2, 21],
  height: 14,
  column: { types: [-4, 30], lists: [58, 40] },
  inside: 1.8,
  value: 10.4,
  head: -22.6,
  says: 36.6,
  size: { code: 6, type: 7.4, small: 5, head: 4.8, say: 5.4 },
  line: 0.6,
  answer: 6,
  note: { y: 47.6, size: LABEL_STYLES.note.size, line: null },
  pills: { at: [LEFT, 45.8], height: 6.8, room: 3, gap: 2, size: 4.2 },
};

export const TALL: Form = {
  half: 38,
  rows: [-28.4, -9.2, 10],
  height: 15,
  column: { types: [0.6, 15.4], lists: [28.6, 18.8] },
  inside: 1.1,
  value: 7,
  head: -39.4,
  says: 26.4,
  size: { code: 4.1, type: 5.6, small: 3.8, head: 3.7, say: 4 },
  line: 0.5,
  answer: 4.4,
  note: { y: 43, size: 3.3, line: 4.6 },
  pills: { at: [-38, 44.6], height: 7.2, room: 2.2, gap: 1.4, size: 3.6 },
};
