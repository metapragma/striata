/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { GroupId } from "./terms";

/** The place of a group: the middle of its top row, and the way to the next row. */
export interface GroupForm {
  readonly at: Place;
  readonly down: number;
}

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  /** The first group while it is alone, and then both groups. */
  readonly alone: GroupForm;
  readonly both: Readonly<Record<GroupId, GroupForm>>;
  /** From the middle of a term to the next one in its row. */
  readonly across: number;
  readonly size: readonly [width: number, height: number];
  readonly words: number;
  /** The bright way of a term, and how far it is from the middle of the pills. */
  readonly way: { readonly width: number; readonly aside: number };
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

const LEFT = CAPTION[0];
const NOTE = LABEL_STYLES.note.size;

export const WIDE: Form = {
  half: -LEFT,
  alone: { at: [0, -19.4], down: 18.4 },
  both: { first: { at: [-36.4, -19.4], down: 18.4 }, second: { at: [51, -19.4], down: 18.4 } },
  across: 30.8,
  size: [29, 8.4],
  words: 4.1,
  way: { width: 1.1, aside: 0.9 },
  note: { y: 47.6, size: NOTE, line: null },
};

export const TALL: Form = {
  half: 38.4,
  alone: { at: [0, -32], down: 18 },
  both: { first: { at: [0, -45], down: 10.8 }, second: { at: [0, 2.4], down: 10.8 } },
  across: 25.8,
  size: [24.6, 6.4],
  words: 3.45,
  way: { width: 0.9, aside: 0.7 },
  note: { y: 43.4, size: 3.3, line: 4.3 },
};
