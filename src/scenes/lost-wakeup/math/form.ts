/**
 * The places of the picture. Time goes to the right. The table is a row at the top, and the
 * bench is a row below it. The way of Ada goes between them, and Ben comes from above.
 */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";

export interface Form {
  /** Where the two rows start and end. */
  readonly ends: readonly [start: number, end: number];
  /** The middle of the two rows. */
  readonly table: number;
  readonly bench: number;
  readonly thickness: number;
  readonly radius: number;
  /** The left end of the names, and their baselines. */
  readonly names: Readonly<Record<"Table" | "Ada" | "Bench", Place>>;
  readonly nameSize: number;
  /** The size of the words in a row. */
  readonly wordSize: number;
  /** The middle of the name of Ben, above the table. */
  readonly ben: number;
  readonly clock: number;
  /** The space around a time that is a button, and the height of the button. */
  readonly button: readonly [room: number, height: number];
  /** The place for what Ada does now. */
  readonly state: { readonly x: number; readonly size: number };
  readonly line: number;
  readonly dot: number;
  /** The area of the lock goes over the rows by this much. Its word is this much above the bench. */
  readonly lock: { readonly over: number; readonly word: number; readonly size: number };
  readonly pills: PillForm;
  readonly note: Place;
}

const { value, note } = LABEL_STYLES;

export const WIDE: Form = {
  ends: [-61, 60],
  table: -2,
  bench: 29,
  thickness: 12,
  radius: 2,
  names: {
    Table: [CAPTION[0], 0.1],
    Ada: [CAPTION[0], 15.6],
    Bench: [CAPTION[0], 31.1],
  },
  nameSize: 6.2,
  wordSize: 5.2,
  ben: -14.6,
  clock: -24.4,
  button: [2.2, 5.6],
  state: { x: 74, size: 7 },
  line: 0.9,
  dot: 1.5,
  lock: { over: 1.6, word: 4, size: 4.4 },
  pills: { at: [CAPTION[0], 45], height: 8, room: 5, gap: 3, size: value.size },
  note: [CAPTION[0], 46.4],
};

/** The names stand between the rows, so that the rows are longer. */
export const TALL: Form = {
  ends: [-37.6, 26.4],
  table: -23,
  bench: 18,
  thickness: 12,
  radius: 1.5,
  names: { Table: [-37.4, -11.6], Ada: [-37.4, -0.8], Bench: [-37.4, 10] },
  nameSize: 4.3,
  wordSize: 4.58,
  ben: -34.4,
  clock: -45,
  button: [0.7, 5.6],
  state: { x: 33.4, size: 4.6 },
  line: 0.8,
  dot: 1.3,
  lock: { over: 1.4, word: 3.4, size: 4 },
  pills: { at: [-37.4, 36], height: 7.4, room: 3, gap: 1.8, size: 4.2 },
  note: [-37.4, 45.6 + note.size * 0.3],
};
