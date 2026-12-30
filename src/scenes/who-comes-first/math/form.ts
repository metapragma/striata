/**
 * The places of the picture. The grooves lie on each other, and time goes to the
 * right. The people stand beside the grooves in the wide form, and below them in the
 * form for a phone.
 */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { ArrowForm } from "../../../math/outline";
import type { Person, Where } from "./mix";

/** The places along the time. */
export interface Along {
  /** Where a groove starts and ends. */
  readonly ends: readonly [start: number, end: number];
  /** From the middle of a step to the middle of the next one. */
  readonly step: number;
  /** The length of a step on the groove. */
  readonly block: number;
  /** The size of a person's name in a step. */
  readonly inBlock: number;
}

export interface Form {
  /** The height of the middle of each groove. */
  readonly groove: Readonly<Record<Where, number>>;
  readonly thickness: number;
  /** The way along the time: before the people have their places, and beside them. */
  readonly along: { readonly alone: Along; readonly beside: Along };
  readonly radius: number;
  /** The name of a price: its left edge and its size. */
  readonly name: { readonly x: number; readonly size: number };
  /** The ground of the name of a price that the person can click: the room beside the name, and the height. */
  readonly button: readonly [room: number, height: number];
  readonly clock: number;
  /** The places of the people when the arrows have room between them. */
  readonly people: Readonly<Record<Person, Place>>;
  readonly circle: number;
  readonly inCircle: number;
  /** The places of the people in a row, one after the other, and the radius there. */
  readonly row: readonly Place[];
  readonly rowCircle: number;
  /** How far the arrow from the first to the last person goes around the middle one. */
  readonly around: number;
  readonly arrow: ArrowForm;
  /** The size of the name beside an arrow. */
  readonly arrowName: number;
  /** The lines below the grooves, and the words "Cem first" below them. */
  readonly bar: number;
  readonly words: number;
  readonly wordSize: number;
  readonly note: Place;
  /** The answer "Nobody", outside of the people and their arrows. */
  readonly nobody: { readonly at: Place; readonly size: readonly [number, number] };
}

const { value, note } = LABEL_STYLES;

export const WIDE: Form = {
  groove: { shop: -14, web: 2, app: 18 },
  thickness: 14,
  along: {
    alone: { ends: [-64, 84.5], step: 24.2, block: 17, inBlock: 6 },
    beside: { ends: [-64, 19], step: 13.4, block: 10.6, inBlock: 4.2 },
  },
  radius: 2,
  name: { x: CAPTION[0], size: 6.2 },
  button: [2.4, 9.4],
  clock: -24.6,
  people: { Ada: [37, -8], Ben: [77, -8], Cem: [57, 25] },
  circle: 8,
  inCircle: value.size,
  row: [
    [34, 4],
    [57, 4],
    [80, 4],
  ],
  rowCircle: 6.8,
  around: 19,
  arrow: { width: 1, head: [3.6, 4] },
  arrowName: note.size,
  bar: 29.6,
  words: 36.6,
  wordSize: value.size,
  note: [CAPTION[0], 46],
  nobody: { at: [57, 41.4], size: [22, 8.4] },
};

/** The people stand below the grooves, so the grooves keep their length. */
const TALL_ALONG: Along = { ends: [-23.4, 37.4], step: 9.9, block: 8, inBlock: 3.1 };
export const TALL: Form = {
  groove: { shop: -38.4, web: -27.6, app: -16.8 },
  thickness: 9.4,
  along: { alone: TALL_ALONG, beside: TALL_ALONG },
  radius: 1.4,
  name: { x: -37.4, size: 4.9 },
  button: [1.4, 7.4],
  clock: -46.2,
  people: { Ada: [-20, 8], Ben: [20, 8], Cem: [0, 35] },
  circle: 7,
  inCircle: 4.7,
  row: [
    [-26, 18],
    [0, 18],
    [26, 18],
  ],
  rowCircle: 6.4,
  around: 17,
  arrow: { width: 0.9, head: [3.2, 3.6] },
  arrowName: 3.6,
  bar: -9.4,
  words: -4.6,
  wordSize: 4.2,
  note: [-37.4, 47],
  nobody: { at: [24, 35], size: [20, 8] },
};

/** The middle of a step at a time. The first time is 1. */
export function middleAt({ ends, step, block }: Along, time: number): number {
  return ends[0] + (time - 1) * step + (step - block) + block / 2;
}
