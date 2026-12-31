/**
 * The places of the picture. Time goes to the right. The stock is a row in the middle. The
 * work of Ada is above it, and the work of Ben is below it, so no way crosses another one.
 */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";
import type { Person } from "./stock";

export interface Form {
  /** Where the row starts and ends. */
  readonly ends: readonly [start: number, end: number];
  readonly row: number;
  readonly thickness: number;
  readonly radius: number;
  /** The middle of the work of each person. */
  readonly lane: Readonly<Record<Person, number>>;
  readonly work: { readonly height: number; readonly size: number };
  /** The work starts this much before its read, and ends this much after its write. A part of a minute, and at most a length. */
  readonly over: { readonly part: number; readonly most: number };
  /** The left end of the names, and their baselines. */
  readonly names: Readonly<Record<Person, Place>>;
  /** The word "Stock": beside the row, or above the last number if the ways need the room above the row. */
  readonly stock: { readonly at: Place; readonly anchor: "start" | "middle" };
  readonly nameSize: number;
  /** The digits in the row, and the space before them. */
  readonly number: { readonly size: number; readonly room: number };
  readonly clock: number;
  /** The space around a time that is a button, and the height of the button. */
  readonly button: readonly [room: number, height: number];
  readonly now: { readonly x: number; readonly size: number };
  readonly line: number;
  readonly dot: number;
  /** The word "refused". */
  readonly refusedSize: number;
  readonly pills: PillForm;
  readonly note: Place;
}

const { value, count, name, note } = LABEL_STYLES;

export const WIDE: Form = {
  ends: [-61, 60],
  row: 7.4,
  thickness: 15,
  radius: 2,
  lane: { Ada: -13.6, Ben: 28.4 },
  work: { height: 8, size: 5.2 },
  over: { part: 0.3, most: 3 },
  names: {
    Ada: [CAPTION[0], -11.5],
    Ben: [CAPTION[0], 30.5],
  },
  stock: { at: [CAPTION[0], 9.5], anchor: "start" },
  nameSize: 6.2,
  number: { size: 6.4, room: 3 },
  clock: -24.4,
  button: [2.2, 5.6],
  now: { x: 73, size: count.size * 1.3 },
  line: 0.8,
  dot: 1.3,
  refusedSize: 4.8,
  pills: { at: [CAPTION[0], 45], height: 8, room: 5, gap: 3, size: value.size },
  note: [CAPTION[0], 46.4],
};

/** The names stand above and below the work, so that the row is longer. */
export const TALL: Form = {
  ends: [-37.6, 26.4],
  row: -8,
  thickness: 14,
  radius: 1.5,
  lane: { Ada: -29.4, Ben: 13.4 },
  work: { height: 7, size: 4.4 },
  over: { part: 0.3, most: 1.6 },
  names: { Ada: [-37.4, -35.4], Ben: [-37.4, 22.4] },
  stock: { at: [33.2, -13.4], anchor: "middle" },
  nameSize: 4.9,
  number: { size: 5, room: 1 },
  clock: -45,
  button: [0.7, 5.6],
  now: { x: 33.4, size: name.size },
  line: 0.7,
  dot: 1.1,
  refusedSize: 4,
  pills: { at: [-37.4, 36], height: 7.4, room: 3.2, gap: 2, size: 4.4 },
  note: [-37.4, 45.6 + note.size * 0.3],
};
