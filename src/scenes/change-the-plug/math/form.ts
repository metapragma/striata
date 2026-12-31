/**
 * The places of the picture. The boxes stand at the left, from the shell to the last copy. Their
 * lines go to the right, to the screen and to the file.
 */
import { type Spot, spot } from "../../../math/cards";
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import type { Box, End } from "./plugs";

export type Size = readonly [width: number, height: number];

export interface Form {
  readonly left: number;
  readonly box: Size;
  readonly radius: number;
  /** The top of each box: with room for one copy, and with room for two. */
  readonly tops: Readonly<Record<Box, readonly [one: number, two: number]>>;
  /** The words above a box or above an end: how far their baseline is above it. */
  readonly above: number;
  readonly heading: number;
  /** The name of the program, and what it does. On a phone, this has two lines. */
  readonly name: Spot;
  readonly does: readonly [Spot] | readonly [Spot, Spot];
  /** The plug, from the upper left corner of its box. */
  readonly plug: { readonly at: Place; readonly size: Size; readonly text: number };
  /** The space around a plug that also takes a click. */
  readonly reach: number;
  readonly ends: Readonly<Record<End, Place>>;
  readonly end: Size;
  /**
   * Where a line comes to the screen or to the file, from the top. The line of the shell comes above
   * the words. The line of a copy comes to the row of its word.
   */
  readonly lands: { readonly shell: number; readonly first: number; readonly next: number };
  /** A word, from the place where the line of its box comes to an end. */
  readonly word: Spot;
  readonly pills: PillForm;
  readonly note: NoteForm;
}

const { note, value } = LABEL_STYLES;
const [LEFT] = CAPTION;

export const WIDE: Form = {
  left: LEFT,
  box: [62, 17],
  radius: 1.6,
  tops: { shell: [-24, -25.4], hello: [10.8, -2.6], bye: [10.8, 20.2] },
  above: 1.7,
  heading: 3.4,
  name: spot(3.2, 7.4, "name", 7),
  does: [spot(3.2, 13.9, "value", 4.7)],
  plug: { at: [51, 4], size: [9, 9], text: 5.6 },
  reach: 2,
  ends: { screen: [26, -24], file: [26, 10.8] },
  end: [-LEFT - 26, 29.5],
  lands: { shell: 8.5, first: 15, next: 9.8 },
  word: spot(4, 1.8, "name", 7),
  pills: { at: [LEFT, 45.6], height: 7.6, room: 5, gap: 3, size: value.size },
  note: { half: -LEFT, note: { y: 47, size: note.size, line: null } },
};

const TALL_LEFT = -39;
export const TALL: Form = {
  left: TALL_LEFT,
  box: [40, 21.5],
  radius: 1.4,
  tops: { shell: [-45.6, -45.6], hello: [-6, -18.8], bye: [-6, 8] },
  above: 1.6,
  heading: 3.2,
  name: spot(2.4, 7.2, "name", 6),
  does: [spot(2.4, 13, "value", 4.1), spot(2.4, 18.2, "value", 4.1)],
  plug: { at: [30.5, 2.4], size: [7.6, 7.6], text: 4.8 },
  reach: 2.4,
  ends: { screen: [15, -45.6], file: [15, -6] },
  end: [24.4, 34],
  lands: { shell: 6.2, first: 16.5, next: 10 },
  word: spot(3, 1.5, "name", 6),
  pills: { at: [TALL_LEFT, 45.6], height: 7, room: 2.8, gap: 1.8, size: 4 },
  note: { half: -TALL_LEFT, note: { y: 43 + note.size * 0.3, size: note.size, line: 4.4 } },
};
