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
  /** How far the lines in the block are to the right. */
  readonly inside: number;
}

export interface Form extends NoteForm {
  readonly code: CodeForm;
  /** The frame of the block: its upper left corner and its size. */
  readonly frame: { readonly at: Place; readonly size: Size };
  /** The name of the memory, in the corner of the frame. */
  readonly name: { readonly at: Place; readonly size: number };
  readonly box: { readonly at: Place; readonly size: Size; readonly text: number };
  /** The value of the result: the middle of it in the block and outside, and the size of its word. */
  readonly card: {
    readonly inside: number;
    readonly outside: number;
    /** How far a result goes that the check refuses. */
    readonly stop: number;
    readonly size: Size;
    readonly text: number;
  };
  /** The type below the value: the baselines of its two lines. */
  readonly type: { readonly first: number; readonly second: number; readonly size: number };
  /** A value on its way from the box. */
  readonly copy: { readonly size: Size; readonly text: number };
  readonly answers: PillForm;
  /** The last step: what leaves, and if the types have effects. */
  readonly values: PillForm;
  readonly effects: PillForm & { readonly title: Place };
}

const LEFT = CAPTION[0];
const NOTE = LABEL_STYLES.note.size;

const PILL_WIDE = { height: 9, room: 4.2, gap: 2.4, size: 5.6 } as const;
export const WIDE: Form = {
  half: -LEFT,
  code: { left: LEFT, top: -17, step: 8.2, size: 5.6, inside: 4 },
  frame: { at: [-32, -27], size: [67.6, 50] },
  name: { at: [-26.5, -16.6], size: 9 },
  box: { at: [-26.5, -11], size: [20, 20], text: 10 },
  card: { inside: 11.6, outside: 60, stop: 15, size: [18, 16], text: 9 },
  type: { first: 14, second: 20, size: 4.8 },
  copy: { size: [11, 8], text: 5.4 },
  answers: { ...PILL_WIDE, at: [LEFT, 36] },
  values: { ...PILL_WIDE, at: [LEFT, 33.6] },
  effects: { ...PILL_WIDE, at: [LEFT + 25, 44.4], title: [LEFT, 46] },
  note: { y: 47.6, size: NOTE, line: null },
};

const PILL_TALL = { height: 7, room: 2.4, gap: 1.2, size: 3.9 } as const;
export const TALL: Form = {
  half: 38,
  code: { left: -38, top: -43.4, step: 5.8, size: 4.2, inside: 3 },
  frame: { at: [-38, -9], size: [47, 36] },
  name: { at: [-34.4, -1.8], size: 6.4 },
  box: { at: [-34.4, 1.6], size: [14, 14], text: 7.4 },
  card: { inside: -7.6, outside: 24.4, stop: -6.2, size: [12.4, 11], text: 6.4 },
  type: { first: 19, second: 23.6, size: 3.5 },
  copy: { size: [7.6, 6], text: 4 },
  answers: { ...PILL_TALL, at: [-38, 33], size: 4.8, room: 3.4, gap: 1.8, height: 7.6 },
  values: { ...PILL_TALL, at: [-38, 34] },
  effects: { ...PILL_TALL, at: [-20, 43.6], title: [-38, 44.8] },
  note: { y: 41.6, size: 3.3, line: 4.4 },
};
