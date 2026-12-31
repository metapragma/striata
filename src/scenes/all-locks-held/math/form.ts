/**
 * The places of the picture. Time goes to the right. Each price has a row, and its end
 * price stands at the right of the row.
 */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";
import { TIMES } from "./film";
import type { Person, Row } from "./locks";

/** The heights that change when the third row comes in. */
export interface Rows {
  /** The middle of each row. */
  readonly row: Readonly<Record<Row, number>>;
  readonly thickness: number;
  /** The baseline of the name of each row. */
  readonly name: Readonly<Record<Row, number>>;
  /** The lower end of the line through all locks of a person. Only Ben has a lock in the third row. */
  readonly foot: Readonly<Record<Person, number>>;
  /** The baseline of the words "Ada first," and "then Ben". */
  readonly below: number;
  /** In a step: the baselines of the name of the person and of the change. */
  readonly inStep: readonly [person: number, change: number];
}

export interface Form {
  /** Where the rows start and end. */
  readonly ends: readonly [start: number, end: number];
  readonly rows: { readonly two: Rows; readonly three: Rows };
  readonly nameSize: number;
  readonly radius: number;
  /** The width of a step, and the space between the step and the edge of its lock. */
  readonly step: number;
  readonly frame: number;
  readonly personSize: number;
  readonly changeSize: number;
  readonly clock: number;
  /** The piece in which a person waits lies below the row of the price. */
  readonly wait: { readonly height: number; readonly gap: number; readonly size: number };
  readonly price: { readonly x: number; readonly size: number; readonly clear: number };
  readonly line: number;
  /** The size of the words "Ada first," and "then Ben". */
  readonly wordSize: number;
  readonly pills: PillForm;
  readonly note: Place;
}

const { value, count, name, note } = LABEL_STYLES;

export const WIDE: Form = {
  ends: [-61, 60],
  rows: {
    two: {
      row: { shop: -11, web: 13.4, hat: 34 },
      thickness: 18,
      name: { shop: -8.9, web: 15.5, hat: 36 },
      foot: { Ada: 26.6, Ben: 26.6 },
      below: 33.2,
      inStep: [-3, 4.2],
    },
    three: {
      row: { shop: -14.4, web: 3.8, hat: 21.2 },
      thickness: 13,
      name: { shop: -12.3, web: 5.9, hat: 23.3 },
      foot: { Ada: 12, Ben: 29.4 },
      below: 36,
      inStep: [-1.5, 3.7],
    },
  },
  nameSize: 6.2,
  radius: 2,
  step: 14.6,
  frame: 1.7,
  personSize: 3.5,
  changeSize: 6.2,
  clock: -24.4,
  wait: { height: 4.8, gap: 0.5, size: 3.9 },
  price: { x: 73, size: count.size * 1.3, clear: 5.4 },
  line: 0.9,
  wordSize: name.size * 0.9,
  pills: { at: [CAPTION[0], 45], height: 8, room: 5, gap: 3, size: value.size },
  note: [CAPTION[0], 46.4],
};

/** The names stand above the rows, so that the rows are longer. */
export const TALL: Form = {
  ends: [-37.6, 26.4],
  rows: {
    two: {
      row: { shop: -25.6, web: 1.4, hat: 24 },
      thickness: 14,
      name: { shop: -34.6, web: -7.6, hat: 16 },
      foot: { Ada: 10.4, Ben: 10.4 },
      below: 16.4,
      inStep: [-2.2, 3.6],
    },
    three: {
      row: { shop: -28, web: -7.8, hat: 11.4 },
      thickness: 11,
      name: { shop: -35.2, web: -14.4, hat: 4.8 },
      foot: { Ada: -0.6, Ben: 18.6 },
      below: 24.6,
      inStep: [-1.3, 3.2],
    },
  },
  nameSize: 4.9,
  radius: 1.5,
  step: 8.6,
  frame: 1.1,
  personSize: 3.2,
  changeSize: 4.1,
  clock: -45,
  wait: { height: 4.6, gap: 0.5, size: 3.5 },
  price: { x: 33.4, size: name.size, clear: 4.6 },
  line: 0.8,
  wordSize: 4.6,
  pills: { at: [-37.4, 34], height: 7.4, room: 3.2, gap: 2, size: 4.4 },
  note: [-37.4, 45.6 + note.size * 0.3],
};

/** The place of a time on the way to the right. The first minute goes from 0.5 to 1.5. */
export function placeOf({ ends }: Form, time: number): number {
  return ends[0] + ((time - 0.5) / TIMES) * (ends[1] - ends[0]);
}
