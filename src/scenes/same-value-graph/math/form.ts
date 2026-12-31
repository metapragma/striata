/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";

/** One order of the code and its values: the left ends of the lines and of the first register. */
export interface SideForm {
  readonly code: number;
  readonly graph: number;
}

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  readonly first: SideForm;
  readonly other: SideForm;
  /** The words above the code, on their baseline. */
  readonly title: { readonly y: number; readonly size: number };
  /** The lines of the code: the top of the first one, and the way to the next one. */
  readonly code: {
    readonly top: number;
    readonly down: number;
    readonly size: readonly [width: number, height: number];
    readonly words: number;
    /** From the left end to the number of the line, and to its words. */
    readonly number: number;
    readonly text: number;
  };
  /** A value: the top of the first row, and the ways to the next register and to the next row. */
  readonly value: {
    readonly top: number;
    readonly across: number;
    /** The largest way to the next row, and the room for all rows below the first one. */
    readonly down: number;
    readonly room: number;
    readonly size: readonly [width: number, height: number];
    readonly words: number;
    /** The name of a register below its last value: its box, and the size of the word. */
    readonly name: {
      readonly size: readonly [width: number, height: number];
      readonly word: number;
    };
  };
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

const LEFT = CAPTION[0];
const NOTE = LABEL_STYLES.note.size;

export const WIDE: Form = {
  half: -LEFT,
  first: { code: LEFT, graph: -46.4 },
  other: { code: 4.2, graph: 39.6 },
  title: { y: -20.4, size: NOTE },
  code: { top: -16.4, down: 10, size: [30, 8.2], words: 4.3, number: 2.4, text: 6.6 },
  value: {
    top: -25.6,
    across: 15.4,
    down: 14.2,
    room: 54,
    size: [11.4, 7.8],
    words: 4.9,
    name: { size: [7.6, 4.6], word: 3.6 },
  },
  note: { y: 47.6, size: NOTE, line: null },
};

export const TALL: Form = {
  half: 38.4,
  first: { code: -38.4, graph: -38.4 },
  other: { code: 2, graph: 2 },
  title: { y: -43.6, size: 3.3 },
  code: { top: -41.6, down: 6.5, size: [32, 5.6], words: 3.6, number: 2, text: 5.8 },
  value: {
    top: -5.6,
    across: 13.8,
    down: 9.8,
    room: 35,
    size: [8.8, 5.6],
    words: 3.7,
    name: { size: [6.4, 3.9], word: 3.2 },
  },
  note: { y: 43.4, size: 3.3, line: 4.3 },
};
