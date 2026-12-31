/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import type { Known } from "./program";

export interface Form extends NoteForm {
  /** The code. `log` has two lines: its input, and what it does. */
  readonly code: {
    readonly size: number;
    /** The left end, and how far a line inside a function is more to the right. */
    readonly left: number;
    readonly inside: number;
    readonly y: readonly [
      f: number,
      log: number,
      body: number,
      first: number,
      second: number,
      end: number,
      call: number,
    ];
  };
  /** The middle of the tiles in the same rows, without the row of the end. */
  readonly rows: readonly [f: number, log: number, first: number, second: number, call: number];
  /** The middle of Y, of the arrow and of X. */
  readonly own: number;
  readonly arrow: number;
  readonly outer: number;
  readonly tile: {
    readonly height: number;
    readonly letter: number;
    readonly known: Readonly<Record<Known, number>>;
    readonly text: number;
  };
  /** The space between two tiles of a block, around them, and around the tiles of a box. */
  readonly seam: number;
  readonly pad: number;
  readonly room: number;
  /** The way between two lines side by side, the radius of their turn, and their width. */
  readonly apart: number;
  readonly turn: number;
  readonly line: number;
  readonly answer: number;
  readonly pills: PillForm;
  /** The pill that puts `trim` into the code, beside the row of the first use. */
  readonly trim: Pick<PillForm, "at" | "height" | "size">;
}

const LEFT = CAPTION[0];
const at = (x: number, y: number): Place => [x, y];

export const WIDE: Form = {
  half: -LEFT,
  code: { size: 6, left: LEFT, inside: 6, y: [-23, -11.6, -4.2, 8, 24, 32, 40] },
  rows: [-25, -10, 6, 22, 38],
  own: 4,
  arrow: 28,
  outer: 58,
  tile: { height: 10.4, letter: 10.4, known: { int: 13, text: 15 }, text: 6.4 },
  seam: 0.7,
  pad: 1.5,
  room: 3.2,
  apart: 2.6,
  turn: 5,
  line: 0.55,
  answer: 6.2,
  note: { y: 47.6, size: LABEL_STYLES.note.size, line: null },
  pills: { at: at(LEFT, 45.8), height: 6.8, room: 3, gap: 2, size: 4.2 },
  trim: { at: at(-36, 6), height: 6.4, size: 4 },
};

export const TALL: Form = {
  half: 38,
  code: { size: 4, left: -38, inside: 2.6, y: [-40.4, -33, -27.4, -6.4, 13, 30.4, 36.8] },
  rows: [-42, -18.4, 2.6, 22, 35],
  own: -7.5,
  arrow: 5,
  outer: 23,
  tile: { height: 7.6, letter: 7.4, known: { int: 9, text: 10.4 }, text: 4.7 },
  seam: 0.6,
  pad: 1.1,
  room: 2,
  apart: 1.9,
  turn: 3.6,
  line: 0.5,
  answer: 4.2,
  note: { y: 43, size: 3.3, line: 4.6 },
  pills: { at: at(-38, 44.6), height: 7.2, room: 2.2, gap: 1.4, size: 3.7 },
  trim: { at: at(1, -8), height: 5.4, size: 3.5 },
};
