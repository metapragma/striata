/** The places of the picture: one row of cells, with a name above it and a name below it. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";

export interface Form extends NoteForm {
  /** The middle of the cells, the way from one cell to the next one, and the size of a cell. */
  readonly y: number;
  readonly next: number;
  readonly cell: readonly [width: number, height: number];
  readonly radius: number;
  /** The shelf, or the room, is behind its cells. It is this much higher and wider at each side. */
  readonly around: readonly [x: number, y: number];
  /** The size of a number in a cell. */
  readonly number: number;
  /** The baselines of the names above and below the row, and their size. */
  readonly name: { readonly above: number; readonly below: number; readonly size: number };
  /** The numbers of the two semaphores: their baseline, their left ends, and the sizes. */
  readonly count: {
    readonly y: number;
    readonly behind: number;
    readonly ahead: number;
    readonly size: number;
    readonly small: number;
  };
  /** The first row of pills: the answers, and later the places on the shelf. */
  readonly pills: PillForm;
  /** The buttons for the two people: after the places on the same line, or on their own line. */
  readonly buttons: number | null;
}

const { note } = LABEL_STYLES;
const [LEFT] = CAPTION;

export const WIDE: Form = {
  y: 2,
  next: 18.32,
  cell: [17, 17],
  radius: 2.2,
  around: [0.66, 1.9],
  number: 6.4,
  name: { above: -10.6, below: 18.6, size: 7 },
  count: { y: 34, behind: LEFT, ahead: LEFT + 3 * 18.32, size: 9, small: note.size },
  pills: { at: [LEFT, 45.4], height: 7.4, room: 3.8, gap: 1.8, size: 4.9 },
  buttons: null,
  half: -LEFT,
  note: { y: 47.4, size: note.size, line: null },
};

export const TALL: Form = {
  y: -26,
  next: 8.38,
  cell: [7.76, 13],
  radius: 1.3,
  around: [0.31, 1.2],
  number: 4.2,
  name: { above: -35.6, below: -13, size: 5.4 },
  count: { y: 2, behind: -37.4, ahead: -37.4 + 4 * 8.38, size: 7.2, small: 3.3 },
  pills: { at: [-37.4, 15], height: 7.4, room: 3, gap: 1.4, size: 3.8 },
  buttons: 26,
  half: 37.4,
  note: { y: 15, size: 3.3, line: 5 },
};
