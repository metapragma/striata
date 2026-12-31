/**
 * The places of the picture. Each job has a column, and the way down is the CPU time that it
 * has used. The levels are parts of this way.
 */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import { STARTS } from "./run";

/** The columns, from left to right. All mails use the same one. */
export const COLUMNS = ["video", "mail", "photo", "game"] as const;
export type Column = (typeof COLUMNS)[number];

/** The part of a minute that shows below the last whole minute: the last level goes on. */
const GOES_ON = 0.55;
/** The space between two minutes of used time. */
export const BETWEEN = 0.5;
/** A level is a little larger than its minutes. */
const AROUND = 0.6;
/** The whole minutes on the way down. */
const MINUTES = 7;

export interface Form extends NoteForm {
  /** The left end and the right end of the levels. */
  readonly ends: readonly [left: number, right: number];
  /** The top of the highest level, and the height of a minute. */
  readonly top: number;
  readonly minute: number;
  /** The space between the minutes of two levels. */
  readonly gap: number;
  readonly radius: number;
  /** The middle of the first column, the way to the next one, and the width of a block. */
  readonly column: number;
  readonly step: number;
  readonly width: number;
  /** The baselines of the names of the jobs and of their CPU time. */
  readonly nameLine: number;
  readonly nameSize: number;
  readonly usedLine: number;
  readonly usedSize: number;
  /** The names of the levels, and the way down to the small words below them. */
  readonly levelSize: number;
  readonly limitSize: number;
  readonly limitDown: number;
  /** The word in a block. */
  readonly stateSize: number;
  readonly pills: PillForm;
  /** The place of a note while there are pills: beside them or below them. */
  readonly beside: Place;
}

const { value, note } = LABEL_STYLES;

export const WIDE: Form = {
  ends: [-46, 74],
  top: -15,
  minute: 6.75,
  gap: 1.8,
  radius: 1.6,
  column: -30,
  step: 29.4,
  width: 23,
  nameLine: -22.6,
  nameSize: 6.6,
  usedLine: -17.6,
  usedSize: note.size,
  levelSize: 6.6,
  limitSize: note.size,
  limitDown: 5.4,
  stateSize: 4.9,
  pills: { at: [CAPTION[0], 46], height: 7.6, room: 4.6, gap: 2.4, size: value.size },
  half: -CAPTION[0],
  note: { y: 47, size: note.size, line: null },
  beside: [27.6, 47.2],
};

export const TALL: Form = {
  ends: [-20.6, 38],
  top: -28,
  minute: 6.4,
  gap: 1.6,
  radius: 1.3,
  column: -13,
  step: 14.6,
  width: 12.6,
  nameLine: -36,
  nameSize: 4.6,
  usedLine: -31,
  usedSize: 3,
  levelSize: 4.3,
  limitSize: 2.9,
  limitDown: 3.9,
  stateSize: 3.7,
  pills: { at: [-37.4, 30], height: 7, room: 2.2, gap: 1.4, size: 3.5 },
  half: 37.4,
  note: { y: 31, size: 3.3, line: 5 },
  beside: [-37.4, 40.4],
};

/** The middle of a column. */
export const xOf = ({ column, step }: Form, name: Column): number =>
  column + COLUMNS.indexOf(name) * step;

/** The top of a whole minute: after so many minutes, a job is directly below this line. */
const topOf = ({ top, minute, gap }: Form, minutes: number): number =>
  top + minutes * minute + gap * STARTS.filter((start) => start > 0 && start <= minutes).length;

/** The height of a job that has used so many minutes. Between two whole minutes, it is on its way. */
export function yOf(form: Form, counted: number): number {
  const whole = Math.floor(counted);
  const [from, to] = [topOf(form, whole), topOf(form, whole + 1)];
  return from + (counted - whole) * (to - from);
}

/** The upper and the lower end of a level. */
export function levelEnds(form: Form, level: number): readonly [top: number, bottom: number] {
  const [start = 0, next] = [STARTS[level], STARTS[level + 1]];
  const top = topOf(form, start);
  return [
    top - AROUND,
    top + ((next ?? MINUTES + GOES_ON) - start) * form.minute - BETWEEN + AROUND,
  ];
}
