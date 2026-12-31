/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";

export interface Form extends NoteForm {
  /** The middle of the lowest place in memory, the way up to the next place, and the height of a bar. */
  readonly base: number;
  readonly pitch: number;
  readonly bar: number;
  /** A number in a bar: from the left end of the bar, and its size. */
  readonly inset: number;
  readonly number: number;
  /** The words in the bars of the first step, and the word in a bar that waits. */
  readonly word: number;
  readonly waits: number;
  /** The numbers of the table: their baseline and their size. */
  readonly table: { readonly y: number; readonly size: number };
  /** The number of boxes, and the number of copies: the left end and the baseline, and the sizes. */
  readonly counts: {
    readonly boxes: Place;
    readonly copies: Place;
    readonly size: number;
    readonly words: number;
  };
  readonly answers: PillForm;
  readonly rounds: PillForm;
  readonly ways: PillForm;
}

const LEFT = CAPTION[0];
const NOTE = LABEL_STYLES.note.size;

const PILL_WIDE = { height: 7.6, room: 3, gap: 1.6, size: 5 } as const;
export const WIDE: Form = {
  half: -LEFT,
  base: 29,
  pitch: 9,
  bar: 8,
  inset: 2.4,
  number: 6,
  word: 5.6,
  waits: NOTE,
  table: { y: 39.6, size: 5 },
  counts: { boxes: [LEFT, -9.6], copies: [-21, -9.6], size: 23, words: 6 },
  answers: { at: [LEFT, -14], height: 10, room: 5, gap: 2.6, size: 6.4 },
  rounds: { ...PILL_WIDE, at: [LEFT, 45.6] },
  ways: { ...PILL_WIDE, at: [6, 45.6] },
  note: { y: 47.6, size: NOTE, line: null },
};

const PILL_TALL = { height: 6.6, room: 2.3, gap: 1.2, size: 4 } as const;
export const TALL: Form = {
  half: 38,
  base: 25,
  pitch: 7.2,
  bar: 6.4,
  inset: 0.9,
  number: 4,
  word: 4.2,
  waits: 3.3,
  table: { y: 33.4, size: 3.9 },
  counts: { boxes: [-38, -27], copies: [8, -27], size: 22, words: 4.6 },
  answers: { at: [-38, -24], height: 8.4, room: 4.4, gap: 2, size: 5.4 },
  rounds: { ...PILL_TALL, at: [-38, 38.6] },
  ways: { ...PILL_TALL, at: [-38, 46.2] },
  note: { y: 41.6, size: 3.3, line: 4.4 },
};
