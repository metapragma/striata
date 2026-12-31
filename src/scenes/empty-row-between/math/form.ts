/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

/** The places of the texts in one half of a row, from its left end. A text with `end` stops there. */
export interface Texts {
  readonly name: number;
  readonly base: number;
  /** The right end of the id of the pilot. */
  readonly id: number;
  /** In the half of the flight. */
  readonly flightId: number;
  readonly code: number;
  /** The right end of the day. */
  readonly day: number;
}

export interface Form {
  /** The left end of the rows, the first row, from one row to the next one, and the height. */
  readonly rows: {
    readonly left: number;
    readonly top: number;
    readonly step: number;
    readonly height: number;
  };
  /** The width of the two halves, the space between them, and how far a flight stands apart. */
  readonly halves: {
    readonly pilot: number;
    readonly flight: number;
    readonly gap: number;
    readonly apart: number;
  };
  readonly texts: Texts;
  /** The names of the two tables, and the names of the columns: their baselines. */
  readonly head: number;
  readonly columns: number;
  /** The width of a line around an empty half. */
  readonly wire: number;
  /** The space before the word of a row. */
  readonly says: number;
  /** The stations: the first baseline, and from one to the next one. `words`: the start of the words beside the name. */
  readonly stations: { readonly at: Place; readonly step: number; readonly words: number };
  /** The tile of the condition: its size, and its left end, from the left end of the stations. */
  readonly tile: { readonly size: Place; readonly left: number };
  /** The other conditions in the last step: the words over them, and the upper left corners. */
  readonly others: { readonly head: Place; readonly at: readonly Place[] };
  readonly count: { readonly at: Place; readonly anchor: "start" | "end"; readonly size: number };
  readonly sizes: {
    readonly name: number;
    readonly data: number;
    readonly head: number;
    readonly column: number;
    readonly station: number;
    readonly words: number;
    readonly tile: number;
    readonly says: number;
  };
  readonly note: { readonly at: Place; readonly size: number };
}

const NOTE = LABEL_STYLES.note.size;
const [LEFT] = CAPTION;

export const WIDE: Form = {
  rows: { left: -10, top: -17, step: 8.7, height: 7.7 },
  halves: { pilot: 38, flight: 36, gap: 0.5, apart: 8 },
  texts: { name: 2.6, base: 17, id: 35.6, flightId: 2.4, code: 12, day: 33.4 },
  head: -23.4,
  columns: -18.7,
  wire: 0.4,
  says: 2.6,
  stations: { at: [LEFT, -11.5], step: 14.6, words: 13 },
  tile: { size: [19, 6.6], left: 48.4 },
  others: {
    head: [LEFT + 48.4, 28.4],
    at: [
      [LEFT + 48.4, 30.2],
      [LEFT + 48.4, 37.8],
    ],
  },
  count: { at: [LEFT, 41.4], anchor: "start", size: 11.56 },
  sizes: {
    name: 5.11,
    data: 3.2,
    head: 5.6,
    column: 2.95,
    station: 6.9,
    words: NOTE,
    tile: 3.2,
    says: 3.56,
  },
  note: { at: [LEFT, 48.8], size: NOTE },
};

export const TALL: Form = {
  rows: { left: -38, top: -12, step: 8.1, height: 7.1 },
  halves: { pilot: 30, flight: 27, gap: 0.4, apart: 7 },
  texts: { name: 1.8, base: 13.9, id: 28.2, flightId: 1.8, code: 9.4, day: 25.2 },
  head: -16.8,
  columns: -13.3,
  wire: 0.3,
  says: 1.6,
  stations: { at: [-38, -41], step: 7.8, words: 10.6 },
  tile: { size: [16.4, 5.6], left: 38.7 },
  others: {
    head: [21.6, -45.4],
    at: [
      [21.6, -44.2],
      [21.6, -37.6],
    ],
  },
  count: { at: [38, -22.6], anchor: "end", size: 7.2 },
  sizes: {
    name: 4.4,
    data: 2.55,
    head: 4,
    column: 2.5,
    station: 4.6,
    words: 2.8,
    tile: 2.7,
    says: 2.6,
  },
  note: { at: [-38, 48.8], size: 2.95 },
};
