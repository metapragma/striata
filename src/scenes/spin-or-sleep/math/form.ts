/** The places of the picture. Time goes to the right, and each row is a CPU for one way to wait. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import { END, START, type Way } from "./run";

/** The rows. With one CPU, there are only two. */
export type Row = "Ada" | Way;

/** A name of a row and its small words, or its number and its small words. */
interface HeadForm {
  readonly name: number;
  readonly small: number;
}

export interface Form extends NoteForm {
  /** The left end and the right end of the time. */
  readonly ends: readonly [left: number, right: number];
  /** The middle of the height of each row, with two CPUs and with one CPU. */
  readonly two: Readonly<Record<Row, number>>;
  readonly one: Readonly<Record<"spin" | "sleep", number>>;
  readonly thickness: number;
  readonly radius: number;
  /** The line at the time when Ada lets go comes out of a row by this length. */
  readonly out: number;
  readonly wordSize: number;
  readonly head: HeadForm;
  /** From the middle of a row down to the baseline of its name, of its small words, and the same for the number. */
  readonly nameDown: number;
  readonly smallDown: number;
  /** True: the small words are beside the name. False: they are below it. */
  readonly inOneLine: boolean;
  /** The end of the numbers at the right. */
  readonly sum: number;
  /** From the middle of the lowest row down to the baseline of the numbers of the time. */
  readonly timesDown: number;
  readonly timeSize: number;
  readonly pills: PillForm;
  /** The place of a note while there are pills. */
  readonly beside: Place;
}

const { value, note } = LABEL_STYLES;

export const WIDE: Form = {
  ends: [-46, 62.5],
  two: { Ada: -18, spin: -3.4, sleep: 11.2, both: 25.8 },
  one: { spin: -12, sleep: 6 },
  thickness: 10,
  radius: 1.8,
  out: 2.3,
  wordSize: 4.4,
  head: { name: 6.4, small: note.size },
  nameDown: 0.4,
  smallDown: 5,
  inOneLine: false,
  sum: -CAPTION[0],
  timesDown: 10.6,
  timeSize: note.size,
  pills: { at: [CAPTION[0], 46], height: 7.6, room: 4.6, gap: 2.4, size: value.size },
  half: -CAPTION[0],
  note: { y: 47, size: note.size, line: null },
  beside: [-14, 47.2],
};

export const TALL: Form = {
  ends: [-37.4, 37.4],
  two: { Ada: -29.6, spin: -14, sleep: 1.6, both: 17.2 },
  one: { spin: -22, sleep: -4 },
  thickness: 7.6,
  radius: 1.4,
  out: 0.7,
  wordSize: 2.9,
  head: { name: 4.5, small: 3 },
  nameDown: -6,
  smallDown: -6,
  inOneLine: true,
  sum: 37.4,
  timesDown: 7.6,
  timeSize: 2.9,
  pills: { at: [-37.4, 32], height: 7, room: 2.6, gap: 1.6, size: 3.7 },
  half: 37.4,
  note: { y: 31.6, size: 3.3, line: 5 },
  beside: [-37.4, 41.4],
};

/** The place of a time. */
export const xOf = ({ ends: [left, right] }: Form, time: number): number =>
  left + ((time - START) / (END - START)) * (right - left);
