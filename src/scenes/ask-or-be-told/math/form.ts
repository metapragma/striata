/** The places of the picture: two strips for one hour, or twelve rows. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import { END } from "./hour";

type Range = readonly [first: number, last: number];

export interface Form extends NoteForm {
  /** The place of 9:00, and the width of a minute. */
  readonly first: number;
  readonly minute: number;
  /** The space between two pieces of a row. */
  readonly gap: number;
  /** The radius of the corners of a strip, and of a row. */
  readonly radius: Range;
  /** The strips of one hour, and their names: the left end, the baseline and the size. */
  readonly airline: Range;
  readonly phone: Range;
  readonly names: { readonly x: number; readonly y: Range; readonly size: number };
  /** The size of the gate in a strip. */
  readonly gate: number;
  /** The twelve rows, the space between two of them, and the size of the time beside a row. */
  readonly rows: Range;
  readonly between: number;
  readonly small: number;
  /** The baseline of the times below the rows. */
  readonly times: number;
  /** The line with the longest time: its baseline, and the place and the size of the number. */
  readonly longest: { readonly y: number; readonly x: number; readonly size: number };
  /** The number of messages: at the right of the same line, or below it. */
  readonly cost: { readonly x: number; readonly y: number; readonly anchor: "start" | "end" };
  readonly pills: PillForm;
  /** The way from one line of buttons to the next one, and how many times are on a line. Null: one line. */
  readonly wrap: { readonly down: number; readonly count: number } | null;
}

const { note } = LABEL_STYLES;
const [LEFT] = CAPTION;
/** The hour goes to the right edge of the text. */
const hour = (first: number, right: number) => ({ first, minute: (right - first) / END });

export const WIDE: Form = {
  ...hour(-60, -LEFT),
  gap: 0.5,
  radius: [2.2, 0.8],
  airline: [-23, -10],
  phone: [7, 20],
  names: { x: LEFT, y: [-14.5, 15.5], size: 6 },
  gate: 5,
  rows: [-26.8, 23.2],
  between: 0.75,
  small: 3.3,
  times: 28.3,
  longest: { y: 37.2, x: -60, size: 9 },
  cost: { x: -LEFT, y: 37.2, anchor: "end" },
  pills: { at: [LEFT, 45.4], height: 7.4, room: 2.6, gap: 1.3, size: 4.4 },
  wrap: null,
  half: -LEFT,
  note: { y: 47.4, size: note.size, line: null },
};

export const TALL: Form = {
  ...hour(-28, 36.8),
  gap: 0.35,
  radius: [1.4, 0.7],
  airline: [-35, -24],
  phone: [-8, 3],
  names: { x: -37.4, y: [-38, -11], size: 5.2 },
  gate: 3.7,
  rows: [-43.6, 5],
  between: 0.7,
  small: 3.1,
  times: 9.6,
  longest: { y: 18.4, x: -20, size: 7 },
  cost: { x: -37.4, y: 23.6, anchor: "start" },
  pills: { at: [-37.4, 31], height: 6.4, room: 2.8, gap: 1.4, size: 3.6 },
  wrap: { down: 7.6, count: 2 },
  half: 37.4,
  note: { y: 31, size: 3.3, line: 5 },
};
