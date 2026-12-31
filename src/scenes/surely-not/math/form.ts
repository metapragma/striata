/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import { CELLS } from "./names";

export interface Form {
  /** The left end of the names and of the notes. */
  readonly left: number;
  /** The left end of cell 1, the width of a cell with its space, and the space alone. */
  readonly cells: { readonly left: number; readonly unit: number; readonly gap: number };
  readonly row: { readonly top: number; readonly height: number };
  /** One line for each name: from one line to the next one, and the height of its numbers. */
  readonly line: { readonly step: number; readonly height: number };
  /** The space over the row, and the space below it. */
  readonly over: number;
  readonly under: number;
  readonly sizes: {
    readonly name: number;
    readonly number: number;
    readonly answer: number;
    readonly small: number;
    /** The answer for one name in the last step. */
    readonly own: number;
  };
  /**
   * The words for the list and for the row. In a wide picture they are beside it. In a tall picture
   * the words for the list are one line over it, and the words for the row are at the left of it.
   */
  readonly words: {
    readonly list: { readonly x: number; readonly lines: readonly Words[] };
    readonly row: { readonly x: number; readonly size: number; readonly lines: readonly Words[] };
  };
  /** The large answer, and the reason below it. */
  readonly answer: { readonly at: Place; readonly reason: number };
  /** In the last step: the baselines of the answer for a name and of the name, from the top of its line. */
  readonly own: { readonly x: number; readonly down: number; readonly name: number };
  /** The right end of the click area of a line. */
  readonly end: number;
  readonly note: { readonly y: number; readonly size: number };
  readonly wire: number;
}

/** A line of words, and its baseline from the top of the first line of the list, or of the row. */
export interface Words {
  readonly down: number;
  readonly text: string;
  readonly tone: "text" | "muted";
}

export const WIDE: Form = {
  left: CAPTION[0],
  cells: { left: -63, unit: 6.3, gap: 0.7 },
  row: { top: 12, height: 7 },
  line: { step: 5.7, height: 4.7 },
  over: 3,
  under: 4,
  sizes: { name: 5.11, number: 3.11, answer: 10.6, small: LABEL_STYLES.note.size, own: 4.4 },
  words: {
    list: {
      x: 42,
      lines: [
        { down: 3.6, text: "the list", tone: "text" },
        { down: 8.6, text: "on the disk: slow", tone: "muted" },
      ],
    },
    row: {
      x: 42,
      size: LABEL_STYLES.note.size,
      lines: [
        { down: 2.6, text: `# of ${CELLS} full`, tone: "text" },
        { down: 7.6, text: "in the memory: fast", tone: "muted" },
      ],
    },
  },
  answer: { at: [42, 33], reason: 38.8 },
  own: { x: 42, down: 3.8, name: 3.9 },
  end: 66,
  note: { y: 48.8, size: LABEL_STYLES.note.size },
  wire: 0.4,
};

export const TALL: Form = {
  left: -38,
  cells: { left: -26.2, unit: 4.02, gap: 0.42 },
  row: { top: 4, height: 6 },
  line: { step: 6.3, height: 4.4 },
  over: 2.6,
  under: 3.6,
  sizes: { name: 3.9, number: 2.5, answer: 8.6, small: 2.95, own: 2.55 },
  words: {
    list: { x: -38, lines: [{ down: -1.8, text: "the list, on the disk: slow", tone: "muted" }] },
    row: {
      x: -38,
      size: 2.55,
      lines: [
        { down: 2.4, text: "memory", tone: "muted" },
        { down: 5.4, text: "# full", tone: "text" },
      ],
    },
  },
  answer: { at: [-38, 29], reason: 34.6 },
  own: { x: -38, down: 5.2, name: 2.3 },
  end: 38.4,
  note: { y: 48.8, size: 2.95 },
  wire: 0.36,
};
