/** The places and the sizes of a memory with its frames, and of the programs beside it. */
import { CAPTION, LABEL_STYLES } from "../drawing";

/** The program at the left of the memory, or the one at the right. */
export type Side = -1 | 1;

export interface PagesForm {
  /** The way from the middle to the outer edge of the picture. Both sides are equal. */
  readonly half: number;
  /** The upper edge of the first page and of the first frame. */
  readonly top: number;
  /** The height of a page and of a frame, with the space below it. */
  readonly row: number;
  readonly gap: number;
  readonly radius: number;
  /** The page of a program, at the outer edge. */
  readonly page: { readonly width: number; readonly number: number };
  /** The row of the table, beside its page. `space` is between the two. */
  readonly tile: { readonly width: number; readonly space: number; readonly number: number };
  /**
   * The ways from the left edge to the middle of the number, to the word, and to the name above
   * the words.
   */
  readonly frame: {
    readonly half: number;
    readonly number: number;
    readonly word: number;
    readonly head: number;
  };
  /** The size of the words in the memory, and of the address at which a row starts. */
  readonly text: number;
  readonly start: number;
  /** The names of the programs and of the memory, and the names of the columns. */
  readonly name: { readonly y: number; readonly size: number };
  readonly head: { readonly y: number; readonly size: number };
  /** The addresses below the pages. Each line has large digits and a note. */
  readonly address: {
    /** The baseline of the first line, and the way to the next one. */
    readonly y: number;
    readonly step: number;
    readonly size: number;
    readonly note: number;
    readonly space: number;
    /** True: the note beside the digits has room for a few words only. */
    readonly short: boolean;
  };
  /** The short text at the bottom. `line` is the way to its second line; null: it stands on one line. */
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

export const WIDE: PagesForm = {
  half: -CAPTION[0],
  top: -18.4,
  row: 5.6,
  gap: 0.5,
  radius: 0.9,
  page: { width: 20, number: 4.6 },
  tile: { width: 10, space: 0.6, number: 4.6 },
  frame: { half: 18, number: 5.5, word: 13, head: 13 },
  text: LABEL_STYLES.data.size,
  start: 2.8,
  name: { y: -24.8, size: 5.8 },
  head: { y: -19.9, size: LABEL_STYLES.data.size },
  address: { y: 24.4, step: 8.9, size: 8.6, note: LABEL_STYLES.note.size, space: 2, short: false },
  note: { y: 48.4, size: LABEL_STYLES.data.size, line: null },
};

export const TALL: PagesForm = {
  half: 38,
  top: -40.6,
  row: 5.5,
  gap: 0.5,
  radius: 0.8,
  page: { width: 8.4, number: 4.4 },
  tile: { width: 7.6, space: 0.5, number: 4.4 },
  frame: { half: 11.5, number: 3.4, word: 7.4, head: 10 },
  text: 3,
  start: 2.5,
  name: { y: -46, size: 5.2 },
  head: { y: -42, size: 2.6 },
  address: { y: 22.4, step: 8.7, size: 8.2, note: 3.1, space: 1.6, short: true },
  note: { y: 44.6, size: 2.8, line: 3.6 },
};

export function placesOf(form: PagesForm) {
  const { half, top, row, page, tile, frame } = form;
  const inner = half - page.width - tile.space - tile.width;
  return {
    /** The middle of a page or of a frame, from the top. */
    row: (n: number): number => top + (n + 0.5) * row,
    /** The ways from the middle of the picture. */
    page: { middle: half - page.width / 2, inner: half - page.width },
    tile: { middle: inner + tile.width / 2, inner },
    frame: {
      number: -frame.half + frame.number,
      word: -frame.half + frame.word,
      head: -frame.half + frame.head,
    },
  };
}
