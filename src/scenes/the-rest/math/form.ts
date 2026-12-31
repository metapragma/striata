/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";

/** The two sides of a record that goes through the function: the middle of the input and of the output. */
export interface Pair {
  /** The right end of the names of the rows. `null`: the names are only at the first call. */
  readonly names: number | null;
  readonly in: number;
  readonly out: number;
  readonly width: number;
  /** The middle of each row: `id`, `city`, `size`, and all others. */
  readonly rows: readonly [id: number, city: number, size: number, others: number];
  /** The baseline of "in" and "out". */
  readonly head: number;
}

/** A call also has its record as code, from its right end, and below it what the compiler says. */
export interface Call extends Pair {
  readonly record: Place;
  readonly says: number;
}

export interface Form extends NoteForm {
  /** The baseline of the code. */
  readonly code: number;
  readonly type: Pair;
  /** The words "type of setId". */
  readonly title: Place;
  readonly calls: readonly [first: Call, second: Call];
  /** The height of a place, and how far the open tile goes around its places. */
  readonly height: number;
  readonly pad: number;
  readonly size: {
    readonly code: number;
    readonly letter: number;
    readonly type: number;
    readonly value: number;
    readonly name: number;
    readonly small: number;
    readonly record: number;
    readonly say: number;
  };
  readonly line: number;
  readonly answer: number;
  readonly pills: PillForm;
}

const LEFT = CAPTION[0];
const WIDE_ROWS = { rows: [-10.6, 3.6, 15.9, 28.2], head: -18.8 } as const;
const WIDE_CODE = -26;
export const WIDE: Form = {
  half: -LEFT,
  code: WIDE_CODE,
  type: { names: -68.6, in: -58.5, out: -36.5, width: 17, ...WIDE_ROWS },
  title: [-67, 40.6],
  calls: [
    {
      names: -9,
      in: -0.2,
      out: 19.2,
      width: 14.4,
      record: [26.4, WIDE_CODE],
      says: 40.6,
      ...WIDE_ROWS,
    },
    {
      names: 46.3,
      in: 55.1,
      out: 74.5,
      width: 14.4,
      record: [81.7, WIDE_CODE],
      says: 40.6,
      ...WIDE_ROWS,
    },
  ],
  height: 11,
  pad: 1.3,
  size: {
    code: 5.2,
    letter: 9.4,
    type: 6,
    value: 5.2,
    name: 4.4,
    small: 4.2,
    record: 3.9,
    say: 4.8,
  },
  line: 0.6,
  answer: 6.2,
  note: { y: 47.6, size: LABEL_STYLES.note.size, line: null },
  pills: { at: [LEFT, 45.8], height: 6.8, room: 3, gap: 2, size: 4.2 },
};

const TALL_CALL = {
  width: 13.8,
  rows: [6.2, 15, 22.8, 30.6],
  head: 1,
  says: 39.6,
} as const;
const TALL_RECORD = -3.8;
export const TALL: Form = {
  half: 38,
  code: -46.4,
  type: {
    names: -29.2,
    in: -18.4,
    out: 3.6,
    width: 17.8,
    rows: [-36, -27.2, -19.4, -11.6],
    head: -41.2,
  },
  title: [15, -18.2],
  calls: [
    { names: -29.2, in: -20.6, out: -4.4, record: [-0.6, TALL_RECORD], ...TALL_CALL },
    { names: null, in: 14, out: 30.2, record: [37.1, TALL_RECORD], ...TALL_CALL },
  ],
  height: 7,
  pad: 0.8,
  size: {
    code: 4.2,
    letter: 6.6,
    type: 4.6,
    value: 4.3,
    name: 3.4,
    small: 3.2,
    record: 3,
    say: 3.8,
  },
  line: 0.5,
  answer: 4.4,
  note: { y: 44.6, size: 3.3, line: 4.2 },
  pills: { at: [-38, 45.6], height: 7, room: 2.2, gap: 1.4, size: 3.6 },
};
