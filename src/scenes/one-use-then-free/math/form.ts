/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";

/** A program with its memory: the code in the middle, and one column for each name at its two sides. */
export interface RunForm {
  readonly left: number;
  readonly width: number;
  /** The middle of the first line, and the way to the next line. */
  readonly top: number;
  readonly step: number;
  /** A box in memory: its width, and its height at one moment. */
  readonly bar: readonly [width: number, height: number];
  /** From the left edge to the code, and the size of the code. */
  readonly code: number;
  readonly size: number;
  /** The number in a box, and the name above it. */
  readonly number: number;
  readonly name: number;
}

export interface Form extends NoteForm {
  /** One program, and two programs side by side. */
  readonly one: RunForm;
  readonly pair: readonly [RunForm, RunForm];
  /** A program with long lines. */
  readonly long: RunForm;
  readonly own: RunForm;
  /** The buttons around the lines that a person sets on or off. */
  readonly button: readonly [width: number, height: number];
  /** How many boxes stay: the left end of the number, and the words below it or beside it. */
  readonly count: { readonly at: Place; readonly size: number };
  readonly words: { readonly at: Place; readonly size: number };
  /** The words of the type system in the last step. */
  readonly verdict: { readonly at: Place; readonly size: number };
  readonly answers: PillForm;
}

const LEFT = CAPTION[0];
const NOTE = LABEL_STYLES.note.size;
const NAME = LABEL_STYLES.name.size;

const HALF_WIDE = {
  width: 72,
  top: -14.8,
  step: 10.3,
  bar: [12, 8],
  code: 21,
  size: 5.6,
  number: 5.4,
  name: 5.6,
} as const;
/** The left end of the column beside one program. */
const BESIDE = 30;

export const WIDE: Form = {
  half: -LEFT,
  one: { left: LEFT, ...HALF_WIDE },
  pair: [
    { left: LEFT, ...HALF_WIDE },
    { left: -LEFT - HALF_WIDE.width, ...HALF_WIDE },
  ],
  long: {
    ...HALF_WIDE,
    left: -57,
    width: 114,
    top: -13,
    step: 11.6,
    bar: [15, 8.4],
    code: 25,
    size: 6.4,
  },
  own: { left: LEFT, ...HALF_WIDE, top: -18, step: 9.2, bar: [12, 7.4] },
  button: [28, 7.4],
  count: { at: [BESIDE, 0], size: 34 },
  words: { at: [BESIDE, 21], size: NAME },
  verdict: { at: [BESIDE, 30], size: NOTE },
  answers: { at: [8, 0], height: 9, room: 4.6, gap: 2.4, size: 6 },
  note: { y: 47.6, size: NOTE, line: null },
};

const ONE_TALL = {
  left: -38,
  width: 76,
  top: -36,
  step: 9.6,
  bar: [13, 7.6],
  code: 21,
  size: 5.6,
  number: 5.2,
  name: 5,
} as const;
const PAIR_TALL = {
  ...ONE_TALL,
  width: 36.4,
  bar: [6.8, 7],
  code: 10.8,
  size: 3.3,
  number: 4,
  name: 4,
} as const;

export const TALL: Form = {
  half: 38,
  one: ONE_TALL,
  pair: [PAIR_TALL, { ...PAIR_TALL, left: 1.6 }],
  long: { ...ONE_TALL, code: 15.4, bar: [11.6, 7.6], size: 4.3 },
  own: { ...ONE_TALL, top: -41, step: 8.8, bar: [13, 7.2] },
  button: [27, 7],
  count: { at: [-38, 27], size: 17 },
  words: { at: [-26, 28.6], size: 6 },
  verdict: { at: [-26, 34], size: 3.3 },
  answers: { at: [-38, 28], height: 8, room: 3.4, gap: 1.8, size: 4.6 },
  note: { y: 41.6, size: 3.3, line: 4.4 },
};
