/** The places of the picture. Time goes to the right. Each job has a row, in the order of the queue. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import { END } from "./run";

export interface Form extends NoteForm {
  /** Where the rows start and end. */
  readonly ends: readonly [start: number, end: number];
  /** The middle of the first row, and the way to the next one. */
  readonly top: number;
  readonly step: number;
  readonly thickness: number;
  readonly radius: number;
  readonly nameSize: number;
  /** The space between a name and the end of its pill, in the last step. */
  readonly nameRoom: number;
  /** The size of the words in a piece. */
  readonly pieceSize: number;
  /** The middle of the column with the times, and the baseline of its name. */
  readonly times: Place;
  readonly timesSize: number;
  readonly timeSize: number;
  /** The average: its place below the column. */
  readonly average: Place;
  readonly averageAnchor: "middle" | "end";
  readonly averageSize: number;
  /** The baseline of the numbers of the time. */
  readonly clock: number;
  readonly clockSize: number;
  readonly pills: PillForm;
  /** The place of the note while the scene asks: beside the answers or below them. */
  readonly beside: Place;
}

const { value, note, name } = LABEL_STYLES;

export const WIDE: Form = {
  ends: [-57, 45],
  top: -9.6,
  step: 16,
  thickness: 13.4,
  radius: 2,
  nameSize: 6.6,
  nameRoom: 3.4,
  pieceSize: 5.2,
  times: [64.5, -19.6],
  timesSize: note.size,
  timeSize: name.size,
  average: [64.5, 39.4],
  averageAnchor: "middle",
  averageSize: name.size,
  clock: 35,
  clockSize: note.size,
  pills: { at: [CAPTION[0], 45], height: 8, room: 5, gap: 3, size: value.size },
  half: -CAPTION[0],
  note: { y: 46.4, size: note.size, line: null },
  beside: [-6, 46.4],
};

export const TALL: Form = {
  ends: [-22.6, 25.4],
  top: -28,
  step: 16.4,
  thickness: 14,
  radius: 1.5,
  nameSize: 4.8,
  nameRoom: 1.8,
  pieceSize: 3.4,
  times: [32, -37.6],
  timesSize: 3,
  timeSize: 5,
  average: [37.4, 25],
  averageAnchor: "end",
  averageSize: 5.2,
  clock: 17,
  clockSize: 3.1,
  pills: { at: [-37.4, 32], height: 7.2, room: 2.6, gap: 1.6, size: 3.7 },
  half: 37.4,
  note: { y: 33, size: 3.3, line: 5 },
  beside: [-37.4, 42.6],
};

/** The place of a minute on the way to the right. */
export function xOf({ ends }: Form, time: number): number {
  return ends[0] + (time / END) * (ends[1] - ends[0]);
}
/** The middle of the row at a place in the queue. */
export const yOf = ({ top, step }: Form, place: number): number => top + place * step;
