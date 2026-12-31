/** The places of the picture, in the wide form and in the form for a phone. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm } from "../../../math/parts";
import type { Stop, Way } from "./log";

type Ends = readonly [left: number, right: number];
/** A size that goes with the height of a row, up to a largest size. */
interface Size {
  readonly share: number;
  readonly most: number;
}
export const sizeIn = ({ share, most }: Size, row: number): number => Math.min(share * row, most);

export interface Form extends NoteForm {
  /** The top of the first row, and the height of all rows together. The first row has the page on the disk. */
  readonly top: number;
  readonly height: number;
  readonly disk: Ends;
  /** The memory, or a way that is alone. */
  readonly alone: Ends;
  /** The two ways, side by side. */
  readonly beside: Readonly<Record<Way, Ends>>;
  /** The space between the disk and a line, on each side. */
  readonly around: number;
  /** The part of a row that a line or a page fills. */
  readonly fills: number;
  /** The place of a column in its room, from 0 at the left end to 1 at the right end. */
  readonly columns: Readonly<Record<Stop["column"], number>>;
  readonly page: number;
  /** The width of the page in the memory: if a way is alone, and beside another one. */
  readonly card: { readonly alone: number; readonly beside: number };
  readonly number: Size;
  readonly line: { readonly name: Size; readonly words: Size; readonly pad: number };
  /** The baselines of the names above the rooms, and of the names of the columns. */
  readonly heads: { readonly y: number; readonly size: number };
  readonly columnHeads: {
    readonly y: number;
    readonly size: number;
    readonly words: Readonly<Record<Stop["column"], string>>;
  };
  /** The price after the repair: the baseline below the rooms, and the start of the words beside it. */
  readonly result: { readonly y: number; readonly size: number; readonly words: Place };
  /** The place of this price beside a way that is alone. Null: it is always below. */
  readonly large: { readonly at: Place; readonly size: number; readonly words: Place } | null;
}

const { note, data } = LABEL_STYLES;
const LEFT = CAPTION[0];

export const WIDE: Form = {
  top: -20.4,
  height: 54.6,
  disk: [LEFT, -18],
  alone: [-14, 40],
  beside: { all: [-14, 31.4], short: [36.4, -LEFT] },
  around: 1.8,
  fills: 0.86,
  columns: { down: 0.27, up: 0.73 },
  page: 17,
  card: { alone: 17, beside: 17 },
  number: { share: 0.74, most: 7 },
  line: {
    name: { share: 0.48, most: note.size },
    words: { share: 0.6, most: 5.6 },
    pad: 3.4,
  },
  heads: { y: -27.4, size: note.size },
  columnHeads: { y: -22.6, size: data.size, words: { down: "repeat", up: "take back" } },
  result: { y: 42.6, size: 8, words: [LEFT, 41.8] },
  large: { at: [61, 14], size: 19, words: [61, -3] },
  half: -LEFT,
  note: { y: 48.6, size: note.size, line: null },
};

const TALL_LEFT = -38;

export const TALL: Form = {
  top: -40.6,
  height: 66,
  disk: [TALL_LEFT, -1.4],
  alone: [1.4, -TALL_LEFT],
  beside: { all: [1.4, 18.9], short: [20.5, -TALL_LEFT] },
  around: 1,
  fills: 0.86,
  columns: { down: 0.26, up: 0.74 },
  page: 12,
  card: { alone: 12, beside: 8 },
  number: { share: 0.7, most: 5 },
  line: { name: { share: 0.42, most: 2.9 }, words: { share: 0.5, most: 3.25 }, pad: 2 },
  heads: { y: -46.6, size: 3.1 },
  columnHeads: { y: -42.4, size: 2.8, words: { down: "again", up: "back" } },
  result: { y: 33.6, size: 8, words: [TALL_LEFT, 32.6] },
  large: null,
  half: -TALL_LEFT,
  note: { y: 43.2, size: 3.3, line: 4.6 },
};
