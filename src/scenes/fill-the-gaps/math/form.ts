/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import type { Both } from "./program";

export interface Form extends NoteForm {
  /** The baselines of the lines of code, and of the two lines below them. */
  readonly code: readonly [nextId: number, loud: number, pair: number];
  readonly facts: readonly [first: number, second: number];
  /** The middle of the column of each type. */
  readonly column: Both<number>;
  readonly width: number;
  /** The middle of each row, and the height of a tile. */
  readonly rows: readonly [id: number, others: number, city: number];
  readonly height: number;
  /** How far the frame of an open tile goes around its rows. */
  readonly pad: number;
  /** The way from a frame to the name of its rest, and to the names of the rows. */
  readonly side: number;
  readonly beside: number;
  /** The baseline of the names above the columns. */
  readonly head: number;
  /** The baseline of what the compiler says. */
  readonly says: number;
  readonly size: {
    readonly code: number;
    readonly letter: number;
    /** The name of a rest beside its frame. */
    readonly side: number;
    readonly type: number;
    readonly name: number;
    readonly say: number;
  };
  readonly line: number;
  readonly answer: number;
  readonly pills: PillForm;
}

/** The one type at the end is in the middle of the two columns. */
export const middleOf = ({ column }: Form): number => (column.left + column.right) / 2;

const LEFT = CAPTION[0];
export const WIDE: Form = {
  half: -LEFT,
  code: [-24, -15.5, -7],
  facts: [9, 17.5],
  column: { left: 30.6, right: 66.8 },
  width: 25,
  rows: [-12.6, 4.2, 21],
  height: 14,
  pad: 1.5,
  side: 1.4,
  beside: 8,
  head: -22.6,
  says: 36.6,
  size: { code: 5, letter: 10, side: 6, type: 7.4, name: 4.8, say: 5.4 },
  line: 0.6,
  answer: 6,
  note: { y: 47.6, size: LABEL_STYLES.note.size, line: null },
  pills: { at: [LEFT, 45.8], height: 6.8, room: 3, gap: 2, size: 4.2 },
};

export const TALL: Form = {
  half: 38,
  code: [-46.4, -40.8, -35.2],
  facts: [30, 36],
  column: { left: -9.4, right: 20.6 },
  width: 20,
  rows: [-18.6, -5.4, 7.8],
  height: 11,
  pad: 1.1,
  side: 1,
  beside: 5.8,
  head: -26.6,
  says: 20.4,
  size: { code: 4.1, letter: 8, side: 4.6, type: 6, name: 3.8, say: 4.4 },
  line: 0.5,
  answer: 4.4,
  note: { y: 44.6, size: 3.3, line: 4.2 },
  pills: { at: [-38, 45.6], height: 7, room: 2.2, gap: 1.4, size: 3.6 },
};
