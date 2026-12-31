/** The places of the picture. Time goes to the right. The kernel and each program have a row. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import { END, type Holder } from "./run";

export interface Form extends NoteForm {
  /** Where the rows start and end. */
  readonly ends: readonly [start: number, end: number];
  /** The middle of each row. */
  readonly row: Readonly<Record<Holder, number>>;
  readonly thickness: number;
  readonly radius: number;
  readonly nameSize: number;
  /** The words that say what brought the kernel back: their baseline. */
  readonly cause: number;
  readonly causeSize: number;
  /** In the row of the kernel, while the kernel is away: the width of the line, and the size of its words. */
  readonly away: { readonly line: number; readonly size: number };
  /** The baseline of the numbers of the time. */
  readonly clock: number;
  readonly clockSize: number;
  readonly head: { readonly radius: number; readonly size: number };
  readonly line: number;
  readonly pills: PillForm;
  /** The place of the note while the scene asks, because the answers need its own place. */
  readonly beside: Place;
  /** The same for the note of the last step, which has two lines beside the buttons. */
  readonly besideButtons: { readonly at: Place; readonly line: number };
}

const { value, note } = LABEL_STYLES;

export const WIDE: Form = {
  ends: [-57, -CAPTION[0]],
  row: { kernel: -10, music: 8.6, game: 24.2 },
  thickness: 13.4,
  radius: 2,
  nameSize: 6.6,
  cause: -20.6,
  causeSize: 5,
  away: { line: 0.6, size: 5 },
  clock: 36.6,
  clockSize: note.size,
  head: { radius: 1.3, size: 5 },
  line: 0.9,
  pills: { at: [CAPTION[0], 45], height: 8, room: 5, gap: 3, size: value.size },
  half: -CAPTION[0],
  note: { y: 46.4, size: note.size, line: null },
  beside: [24, 46.4],
  besideButtons: { at: [34, 43.8], line: 4.8 },
};

export const TALL: Form = {
  ends: [-21.8, 37.4],
  row: { kernel: -27, music: -5.6, game: 10.8 },
  thickness: 14,
  radius: 1.5,
  nameSize: 4.8,
  cause: -36.6,
  causeSize: 3.9,
  away: { line: 0.5, size: 4 },
  clock: 23.2,
  clockSize: 3.1,
  head: { radius: 1.1, size: 3.8 },
  line: 0.8,
  pills: { at: [-37.4, 32], height: 7.2, room: 2.6, gap: 1.6, size: 3.7 },
  half: 37.4,
  note: { y: 33, size: 3.3, line: 5 },
  beside: [-37.4, 42.6],
  besideButtons: { at: [-37.4, 42.6], line: 5 },
};

/** The place of a time on the way to the right. */
export function placeOf({ ends }: Form, time: number): number {
  return ends[0] + (time / END) * (ends[1] - ends[0]);
}
