/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";

/** A part of the picture from its left end to its right end. */
export interface Span {
  readonly left: number;
  readonly width: number;
}
/** A row of the picture: the types, or the values. */
export interface RowForm {
  readonly top: number;
  readonly height: number;
}

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  /** The two rows. The line between them is the line of the cut. */
  readonly rows: { readonly type: RowForm; readonly value: RowForm };
  readonly line: number;
  /** How far each half goes away from the line. */
  readonly cut: number;
  /** The module that goes in, and the one that comes out. Two modules share this place. */
  readonly input: Span;
  readonly result: Span;
  readonly between: number;
  /** The edge of the place that two modules share. */
  readonly share: number;
  readonly word: { readonly one: number; readonly two: number };
  readonly box: Span & {
    /** From a row to the upper or the lower end of the box. */
    readonly edge: number;
    readonly word: number;
    /** The words "before the run": from the left end and from the upper end of their half. */
    readonly time: { readonly at: Place; readonly size: number };
  };
  readonly file: RowForm & { readonly word: number };
  /** The line from the file: the place where it goes up, and the radius of its corners. */
  readonly way: { readonly x: number; readonly turn: number };
  /** `bright`: the width of a line that the scene talks about. */
  readonly wire: { readonly width: number; readonly bright: number; readonly gap: number };
  /** A value or a type in the function. */
  readonly moving: {
    readonly size: readonly [width: number, height: number];
    readonly word: number;
  };
  /** The rows of the table. `join`: from their right end to the line that joins them. */
  readonly table: {
    readonly step: number;
    readonly height: number;
    readonly word: number;
    readonly join: number;
  };
  readonly pills: PillForm;
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

const NOTE = LABEL_STYLES.note.size;

export const WIDE: Form = {
  half: -CAPTION[0],
  rows: { type: { top: -16, height: 17 }, value: { top: 7, height: 17 } },
  line: 4,
  cut: 3,
  input: { left: -76, width: 30 },
  result: { left: 46, width: 30 },
  between: 1,
  share: 1.4,
  word: { one: 9, two: 6.4 },
  box: {
    left: -34,
    width: 68,
    edge: 5,
    word: 8,
    time: { at: [4, 5.6], size: NOTE },
  },
  file: { top: 28, height: 8.4, word: 6 },
  way: { x: -80.4, turn: 2.4 },
  wire: { width: 0.9, bright: 1.6, gap: 3 },
  moving: { size: [22, 12], word: 7 },
  table: { step: 7.4, height: 6.4, word: 5, join: 4 },
  pills: { at: [-25, 38], height: 7.6, room: 4, gap: 3, size: 5.6 },
  note: { y: 47.6, size: NOTE, line: null },
};

export const TALL: Form = {
  half: 38,
  rows: { type: { top: -38, height: 19 }, value: { top: -10, height: 19 } },
  line: -14.5,
  cut: 3.4,
  input: { left: -35.4, width: 20.4 },
  result: { left: 18, width: 20 },
  between: 0.8,
  share: 1,
  word: { one: 6, two: 4.3 },
  box: {
    left: -11.6,
    width: 26,
    edge: 5,
    word: 5,
    time: { at: [2.4, 4.6], size: 3.3 },
  },
  file: { top: 15, height: 8.2, word: 4.8 },
  way: { x: -38.2, turn: 1.8 },
  wire: { width: 0.7, bright: 1.3, gap: 1.6 },
  moving: { size: [15, 9.4], word: 4.8 },
  table: { step: 6.9, height: 6, word: 4.2, join: 1.4 },
  pills: { at: [-11.6, 22.6], height: 7.8, room: 3.4, gap: 2.4, size: 4.6 },
  note: { y: 40.4, size: 3.3, line: 4.3 },
};
