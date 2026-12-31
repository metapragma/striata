/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";

type Size = readonly [width: number, height: number];

/** The lines of a program. */
export interface CodeForm {
  readonly left: number;
  /** The baseline of the first line, and the way to the next line. */
  readonly top: number;
  readonly step: number;
  readonly size: number;
  /** How far the lines of a function are to the right of its first line. */
  readonly inside: number;
}
/** The pointers at the left, one below the other, and the boxes at the right. */
export interface MemoryForm {
  /** The middle of the names, and the start and the end of the lines from the pointers to the boxes. */
  readonly names: number;
  readonly from: number;
  readonly to: number;
  /** The middle of the height, and the way from one pointer to the next one. */
  readonly middle: number;
  readonly gap: number;
  readonly box: Size;
  /** The note on a line. `along`: its place, as a part of the way to the box. */
  readonly tag: Size;
  readonly along: number;
  /** A value on its way between a note and a box. */
  readonly card: Size;
  /** The sizes of the texts: a name, a value in a box, a note, the word above a note, a value on its way. */
  readonly text: {
    readonly name: number;
    readonly value: number;
    readonly tag: number;
    readonly word: number;
    readonly card: number;
  };
}

export interface CallForm extends MemoryForm {
  readonly title: Place;
}

export interface Form extends NoteForm {
  readonly code: CodeForm;
  readonly memory: MemoryForm;
  /** The two calls of the function: the memory of each one, and the place of its name. */
  readonly calls: readonly [apart: CallForm, same: CallForm];
  /** The last step: up to three pointers, the button around a name, and the choices. */
  readonly own: MemoryForm;
  readonly button: Size;
  readonly counts: PillForm & { readonly title: Place };
  readonly values: PillForm & { readonly title: Place };
  /** The size of the words above the choices. */
  readonly title: number;
  readonly verdict: { readonly at: Place; readonly size: number };
  /** How many notes are false: the left end of the number, and the words beside it. */
  readonly count: { readonly at: Place; readonly size: number };
  readonly words: { readonly at: Place; readonly size: number };
  /** The same two for the last step. */
  readonly ownCount: { readonly at: Place; readonly size: number };
  readonly ownWords: { readonly at: Place; readonly size: number };
  readonly answers: PillForm;
}

const LEFT = CAPTION[0];
const NOTE = LABEL_STYLES.note.size;

const MEMORY_WIDE: MemoryForm = {
  names: -24,
  from: -18,
  to: 50,
  middle: 2,
  gap: 29,
  box: [31, 26],
  tag: [23, 9.4],
  along: 0.3,
  card: [14.6, 8],
  text: { name: 8.4, value: 11, tag: 5.6, word: 4.6, card: 5.4 },
};
const CALL_WIDE: MemoryForm = {
  ...MEMORY_WIDE,
  to: 54,
  gap: 17,
  box: [27, 13],
  tag: [20, 7.6],
  card: [12.6, 6.4],
  text: { name: 7.2, value: 7.4, tag: 4.8, word: 4.2, card: 4.6 },
};
const PILL_WIDE = { height: 9, room: 4.6, gap: 2.4, size: 6 } as const;

export const WIDE: Form = {
  half: -LEFT,
  code: { left: LEFT, top: -17, step: 9.6, size: 6, inside: 5 },
  memory: MEMORY_WIDE,
  calls: [
    { ...CALL_WIDE, middle: -13, title: [-46, -11.4] },
    { ...CALL_WIDE, middle: 25, title: [-46, 26.6] },
  ],
  own: { ...MEMORY_WIDE, gap: 21, tag: [22, 8.8] },
  button: [11, 11],
  counts: { ...PILL_WIDE, at: [LEFT, -14], title: [LEFT, -21.4] },
  values: { ...PILL_WIDE, at: [LEFT, 6], title: [LEFT, -1.4] },
  title: NOTE,
  verdict: { at: [LEFT, 39], size: NOTE },
  count: { at: [LEFT, 35], size: 15 },
  words: { at: [LEFT + 11, 37], size: 6 },
  ownCount: { at: [LEFT, 26], size: 17 },
  ownWords: { at: [LEFT + 12, 29], size: 6.89 },
  answers: { ...PILL_WIDE, at: [LEFT, 36] },
  note: { y: 47.6, size: NOTE, line: null },
};

const MEMORY_TALL: MemoryForm = {
  names: -34.6,
  from: -30.4,
  to: 14.4,
  middle: 3.4,
  gap: 21,
  box: [23.6, 19],
  tag: [17.2, 7],
  along: 0.29,
  card: [10.6, 6],
  text: { name: 6.4, value: 8, tag: 4.2, word: 3.5, card: 4 },
};
const CALL_TALL: MemoryForm = {
  ...MEMORY_TALL,
  gap: 14,
  box: [21, 11],
  to: 17,
  tag: [16, 6.2],
  text: { name: 6, value: 6, tag: 3.9, word: 3.4, card: 4 },
};
const PILL_TALL = { height: 7.6, room: 3.4, gap: 1.8, size: 4.8 } as const;

export const TALL: Form = {
  half: 38,
  code: { left: -38, top: -43, step: 6.6, size: 4.6, inside: 4 },
  memory: MEMORY_TALL,
  calls: [
    { ...CALL_TALL, middle: -11.4, title: [-38, -23.2] },
    { ...CALL_TALL, middle: 22.6, title: [-38, 8.6] },
  ],
  own: { ...MEMORY_TALL, middle: -5.6, gap: 15.4, tag: [17, 6.4] },
  button: [8, 8],
  counts: { ...PILL_TALL, at: [-38, -39], title: [-38, -45] },
  values: { ...PILL_TALL, at: [4, -39], title: [4, -45] },
  title: 3.3,
  verdict: { at: [-28, 31.6], size: 3.3 },
  count: { at: [-38, 28.4], size: 13 },
  words: { at: [-28, 30.4], size: 5.6 },
  ownCount: { at: [-38, 26], size: 16 },
  ownWords: { at: [-28, 26], size: 5.6 },
  answers: { ...PILL_TALL, at: [-38, 29] },
  note: { y: 41.6, size: 3.3, line: 4.4 },
};
