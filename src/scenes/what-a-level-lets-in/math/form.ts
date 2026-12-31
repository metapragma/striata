/**
 * The places of the picture. From the left to the right: the shop, the wall, and the second look. The
 * first look is at the left of the shop, and on a phone it is above it.
 */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";
import type { Thing } from "./levels";

export interface Form {
  readonly first: {
    readonly left: number;
    /** The middle of each place, and the width of a place. */
    readonly at: Readonly<Record<Thing, Place>>;
    readonly width: number;
    /** The way from the shop: a price comes from this side to its place. */
    readonly from: Place;
  };
  /** The left end and the width of the other columns. */
  readonly shop: readonly [left: number, width: number];
  readonly wall: readonly [left: number, width: number];
  readonly second: readonly [left: number, width: number];
  /** The upper edge of the first row, and the height of a row. */
  readonly top: number;
  readonly row: number;
  readonly price: {
    readonly height: number;
    /** The space between an end of the price and its words. */
    readonly room: number;
    readonly size: number;
  };
  /** The word below a price in the shop: from the left end and from the middle of the price. */
  readonly tag: { readonly right: number; readonly down: number; readonly size: number };
  /** The name of a level. The wall ends at the upper side of a name. */
  readonly level: { readonly height: number; readonly size: number; readonly room: number };
  /** The baselines of the names of the columns: of the first look, and of the others. */
  readonly heads: { readonly first: number; readonly others: number };
  /** The space between a price and the line that ends there. */
  readonly space: number;
  readonly line: number;
  readonly radius: number;
  readonly pills: PillForm;
  /** The first baseline of a note, and the way to the next line. Null: one line. */
  readonly note: { readonly at: Place; readonly line: number | null };
}

const { value, note } = LABEL_STYLES;
const [LEFT] = CAPTION;
const WIDE_TOP = -17;
const WIDE_ROW = 17.4;
const wideRow = (i: number): number => WIDE_TOP + (i + 0.5) * WIDE_ROW;

export const WIDE: Form = {
  first: {
    left: LEFT,
    at: { Book: [-66.1, wideRow(0)], Cap: [-66.1, wideRow(1)], Mug: [-66.1, wideRow(2)] },
    width: 31.36,
    from: [5, 0],
  },
  shop: [-43.5, 34],
  wall: [-2.6, 46],
  second: [50.42, 31.36],
  top: WIDE_TOP,
  row: WIDE_ROW,
  price: { height: 10.2, room: 4.4, size: 5.4 },
  tag: { right: 4.4, down: 8.6, size: 3.3 },
  level: { height: 7, size: 4.7, room: 2 },
  heads: { first: -23, others: -23 },
  space: 1.4,
  line: 0.6,
  radius: 1.6,
  pills: { at: [LEFT, 45.6], height: 7.6, room: 5, gap: 3, size: value.size },
  note: { at: [LEFT, 47], line: null },
};

const TALL_FIRST = -38;

export const TALL: Form = {
  first: {
    left: -39,
    at: { Cap: [-27.2, TALL_FIRST], Mug: [-1.6, TALL_FIRST], Book: [24, TALL_FIRST] },
    width: 23.6,
    from: [0, 5],
  },
  shop: [-39, 22.6],
  wall: [-14.6, 29.2],
  second: [16.4, 22.6],
  top: -20,
  row: 16,
  price: { height: 9, room: 2.7, size: 4.3 },
  tag: { right: 1.6, down: 7.8, size: 3.2 },
  level: { height: 6, size: 3.3, room: 0.3 },
  heads: { first: -45, others: -25 },
  space: 0.6,
  line: 0.5,
  radius: 1.4,
  pills: { at: [-39, 38], height: 7, room: 2.6, gap: 1.6, size: 3.8 },
  note: { at: [-39, 38 + note.size * 0.3], line: 5 },
};
