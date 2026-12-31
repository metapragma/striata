/**
 * The places of the picture: the plane of all pairs of numbers, and the table with the two rows.
 * In the plane, the north door goes to the right, and the south door goes up.
 */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { ArrowForm } from "../../../math/outline";
import type { PillForm } from "../../../math/parts";

export interface Form {
  readonly plane: {
    /** The middle of the place with no guards. */
    readonly zero: Place;
    /** From a place to the next one, and the space between their surfaces. */
    readonly step: readonly [width: number, height: number];
    readonly gap: number;
    readonly radius: number;
    readonly size: number;
    /** The middle of the numbers of the two doors. */
    readonly north: number;
    readonly south: number;
    readonly names: Readonly<Record<"north" | "south", Place>>;
  };
  readonly arrow: ArrowForm;
  /** The space between the middle of a place and an arrow, to the side and upright. */
  readonly clear: readonly [side: number, up: number];
  readonly edge: number;
  readonly table: {
    readonly name: number;
    readonly saw: number;
    readonly now: number;
    readonly word: number;
    readonly head: number;
    readonly rows: Readonly<Record<"north" | "south" | "all", number>>;
    /** The height of a row in the frame, and the two ends of the frame. */
    readonly high: number;
    readonly ends: readonly [left: number, right: number];
    readonly line: number;
    readonly nameSize: number;
    readonly size: number;
    readonly wordSize: number;
  };
  readonly pills: PillForm;
  readonly note: Place;
}

const { value, note } = LABEL_STYLES;

export const WIDE: Form = {
  plane: {
    zero: [-66.6, 23.6],
    step: [16.4, 13.9],
    gap: 0.9,
    radius: 1.6,
    size: 5.6,
    north: 34.2,
    south: -79.6,
    names: { north: [-5.6, 35.4], south: [CAPTION[0], -27.6] },
  },
  arrow: { width: 1.7, head: [2.6, 4.2] },
  clear: [3, 3.3],
  edge: 0.7,
  table: {
    name: 10,
    saw: 46.8,
    now: 59.8,
    word: 67.4,
    head: -18.8,
    rows: { north: -8, south: 4.5, all: 20 },
    high: 10.6,
    ends: [6.4, 87.4],
    line: 12.4,
    nameSize: 6.2,
    size: 7.2,
    wordSize: 5,
  },
  pills: { at: [CAPTION[0], 45], height: 8, room: 5, gap: 3, size: value.size },
  note: [CAPTION[0], 46.4],
};

/** The table stands below the plane. */
export const TALL: Form = {
  plane: {
    zero: [-23.8, -5.8],
    step: [17.2, 11],
    gap: 0.8,
    radius: 1.4,
    size: 5.2,
    north: 3,
    south: -35.8,
    names: { north: [-32.2, 8.6], south: [-37.4, -46.4] },
  },
  arrow: { width: 1.6, head: [2.2, 3.8] },
  clear: [3, 2.9],
  edge: 0.7,
  table: {
    name: -36.2,
    saw: -5.4,
    now: 9,
    word: 15.6,
    head: 14.4,
    rows: { north: 20.2, south: 27, all: 35.4 },
    high: 7,
    ends: [-38.6, 38.6],
    line: 31.8,
    nameSize: 4.7,
    size: 5.2,
    wordSize: 4.2,
  },
  pills: { at: [-37.4, 43.4], height: 7, room: 3, gap: 1.8, size: 4.2 },
  note: [-37.4, 43.4 + note.size * 0.3],
};
