/** The places of the picture. Each job has a row, and the way to the right is its count. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import { JOBS, type Job } from "./run";

export interface Form extends NoteForm {
  /** Where the rows start and end. */
  readonly ends: readonly [left: number, right: number];
  /** The middle of the first row, and the way to the next one. */
  readonly top: number;
  readonly step: number;
  readonly thickness: number;
  readonly radius: number;
  /** The space between two pieces. */
  readonly between: number;
  /** The mark at the count of a job: its width, and by how much it comes out of the row. */
  readonly mark: readonly [width: number, out: number];
  readonly nameSize: number;
  readonly smallSize: number;
  /** From the middle of a row down to the middle of the name, and to the baseline of its share. */
  readonly nameDown: number;
  readonly shareDown: number;
  /** True: the share is beside the name, and the words "CPU time" are beside the first number. */
  readonly inOneLine: boolean;
  /** The space between a name and the end of its pill, and the height of this pill. */
  readonly nameRoom: number;
  readonly namePill: number;
  /** The size of the words in a row. */
  readonly wordSize: number;
  /** The place of the CPU times: the middle of the column, or its right end. */
  readonly times: number;
  /** The width of the longest CPU time, with a space before it. */
  readonly timeRoom: number;
  /** The baseline of the numbers of the count, and the way down from there to the word "Count". */
  readonly ticks: number;
  readonly countDown: number;
  readonly pills: PillForm;
  /** The place of a note while there are pills: beside them or below them. */
  readonly beside: Place;
}

const { value, note } = LABEL_STYLES;

export const WIDE: Form = {
  ends: [-46, 58],
  top: -11,
  step: 17,
  thickness: 12.4,
  radius: 1.8,
  between: 0.5,
  mark: [1.5, 1.4],
  nameSize: 6.6,
  smallSize: note.size,
  nameDown: -1.6,
  shareDown: 6.4,
  inOneLine: false,
  nameRoom: 3.2,
  namePill: 8,
  wordSize: 4.6,
  times: 70.6,
  timeRoom: 0,
  ticks: 36.6,
  countDown: 0,
  pills: { at: [CAPTION[0], 45.6], height: 7.6, room: 4.6, gap: 2.4, size: value.size },
  half: -CAPTION[0],
  note: { y: 46.6, size: note.size, line: null },
  beside: [-14, 46.8],
};

export const TALL: Form = {
  ends: [-37.4, 37.4],
  top: -24.4,
  step: 19,
  thickness: 8,
  radius: 1.4,
  between: 0.4,
  mark: [1.1, 0.9],
  nameSize: 4.6,
  smallSize: 3,
  nameDown: -8.6,
  shareDown: -7.1,
  inOneLine: true,
  nameRoom: 1.8,
  namePill: 6.4,
  wordSize: 3.3,
  times: 37.4,
  timeRoom: 15.3,
  ticks: 22,
  countDown: 4,
  pills: { at: [-37.4, 31.4], height: 7, room: 2.6, gap: 1.6, size: 3.7 },
  half: 37.4,
  note: { y: 31.6, size: 3.3, line: 5 },
  beside: [-37.4, 41],
};

/** The place of a count, if the row goes up to `reach`. */
export const xOf = ({ ends: [left, right] }: Form, reach: number, count: number): number =>
  left + (count / reach) * (right - left);
/** The middle of the row of a job. */
export const yOf = ({ top, step }: Form, job: Job): number => top + JOBS.indexOf(job) * step;
