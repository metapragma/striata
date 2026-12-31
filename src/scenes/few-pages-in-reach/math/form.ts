/** The places and the sizes of the picture: for a wide screen, and for a phone. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";

export interface Form extends NoteForm {
  /** The height of a row, with the space below it. */
  readonly row: number;
  readonly gap: number;
  readonly radius: number;
  /** The numbers of the days: the upper left corner, and the way from one day to the next one. */
  readonly grid: { readonly at: Place; readonly step: number; readonly size: number };
  /** The number of a page, at the right end of its row: the way from there to the list is free. */
  readonly page: { readonly left: number; readonly width: number; readonly size: number };
  /** A row of the table: the number of a page and its frame, side by side. */
  readonly pair: {
    readonly page: number;
    readonly frame: number;
    readonly space: number;
    readonly size: number;
  };
  /** The upper left corner of the list, and of the table. */
  readonly list: Place;
  readonly table: Place;
  /**
   * The upright part of the line from the list to the table, if the table is below the list. null:
   * the table is beside the list, and the line goes there directly.
   */
  readonly bend: number | null;
  /** The names above the parts and above the columns. `up`: the way from the first row to the baseline. */
  readonly name: { readonly up: number; readonly size: number };
  readonly head: { readonly up: number; readonly size: number };
  /** The number of look-ups of each sum. A number ends at `at`, and its words start after `space`. */
  readonly result: {
    readonly name: Place;
    readonly at: Place;
    readonly step: number;
    readonly size: number;
    readonly words: number;
    readonly space: number;
  };
  /** The buttons in the last step: the order, and the size of a page. */
  readonly orders: PillForm;
  readonly sizes: PillForm;
}

const wide = { height: 6.4, room: 3, gap: 2, size: 4.2 } as const;
const tall = { height: 6.2, room: 2, gap: 1.4, size: 3.5 } as const;

export const WIDE: Form = {
  half: -CAPTION[0],
  row: 5.6,
  gap: 0.5,
  radius: 0.9,
  grid: { at: [CAPTION[0], -18.4], step: 8.3, size: 4.4 },
  page: { left: -22.6, width: 9.6, size: 4.6 },
  pair: { page: 9.6, frame: 14, space: 0.6, size: 4.6 },
  list: [8, -18.4],
  table: [-CAPTION[0] - 24.2, -18.4],
  bend: null,
  name: { up: 6.4, size: 5.8 },
  head: { up: 1.5, size: LABEL_STYLES.data.size },
  result: {
    name: [8, 13],
    at: [19, 23.5],
    step: 9,
    size: 8.6,
    words: LABEL_STYLES.note.size,
    space: 2.4,
  },
  orders: { at: [CAPTION[0], 32.4], ...wide },
  sizes: { at: [CAPTION[0], 40.6], ...wide },
  note: { y: 48.4, size: LABEL_STYLES.data.size, line: null },
};

export const TALL: Form = {
  half: 38,
  row: 5.3,
  gap: 0.5,
  radius: 0.8,
  grid: { at: [-38, -39.6], step: 5.2, size: 4 },
  page: { left: -1, width: 6, size: 4.2 },
  pair: { page: 7, frame: 10, space: 0.5, size: 4.2 },
  list: [20.5, -39.6],
  table: [20.5, -7.4],
  bend: 39.4,
  name: { up: 4.6, size: 4.8 },
  head: { up: 1.2, size: 2.7 },
  result: { name: [-38, 12], at: [-28, 20.4], step: 7.2, size: 7, words: 3.3, space: 1.8 },
  orders: { at: [-38, 29], ...tall },
  sizes: { at: [-38, 36.2], ...tall },
  note: { y: 44.4, size: 2.8, line: 3.7 },
};

/** The width of a row of the table: the page, the space, and the frame. */
export const pairWidth = ({ pair }: Form): number => pair.page + pair.space + pair.frame;
