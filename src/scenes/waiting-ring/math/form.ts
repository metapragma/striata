/**
 * The places of the picture, in the wide form and in the form for a phone. Each form has two
 * plans: the things around a ring, and the same things on three levels. A person stands on the
 * way between their two things, or a little beside it.
 */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";
import type { Person, Thing } from "./locks";

export interface Layout {
  readonly things: Readonly<Record<Thing, Place>>;
  readonly people: Readonly<Record<Person, Place>>;
}

export interface Form {
  readonly ring: Layout;
  readonly levels: Layout;
  readonly card: { readonly size: Place; readonly radius: number; readonly words: number };
  readonly pill: { readonly size: Place; readonly words: number };
  readonly arm: {
    /** The width of an arm that reaches, and of an arm that holds. */
    readonly thin: number;
    readonly thick: number;
    readonly head: readonly [length: number, width: number];
    /** The space between an arrow and the thing. */
    readonly gap: number;
  };
  /** The band behind a ring. */
  readonly band: number;
  /** The line under each level, from one x to the other. The number stands on its left end. */
  readonly floor: { readonly ends: Place; readonly below: number; readonly number: number };
  /** The list of the people who are done: its first line, the first name, and the way to the next name. */
  readonly list: {
    readonly title: Place;
    readonly at: Place;
    readonly next: Place;
    readonly size: number;
  };
  readonly pills: PillForm;
  readonly note: Place;
}

const { value, note } = LABEL_STYLES;

export const WIDE: Form = {
  ring: {
    things: { Hat: [-24, -18], Shirt: [14, 27], Shoes: [-62, 27], Bag: [73, -18] },
    people: { Ada: [-3, 3.5], Ben: [-24, 27], Cem: [-45, 3.5], Dan: [25, -18] },
  },
  levels: {
    things: { Hat: [-8, -18], Shirt: [20, 29], Shoes: [-64, 6], Bag: [73, -18] },
    people: { Ada: [13, 3.5], Ben: [-22, 22.5], Cem: [-34, -2.2], Dan: [25, -18] },
  },
  card: { size: [25, 11.4], radius: 2, words: 6.2 },
  pill: { size: [19, 8.8], words: 5.4 },
  arm: { thin: 0.8, thick: 2.2, head: [3.4, 3.4], gap: 1.5 },
  band: 10,
  floor: { ends: [CAPTION[0], 48], below: 1.2, number: 6.4 },
  list: { title: [58, 1], at: [58, 9.4], next: [0, 8.4], size: 7 },
  pills: { at: [CAPTION[0], 45], height: 8, room: 5, gap: 3, size: value.size },
  note: [CAPTION[0], 46.4],
};

export const TALL: Form = {
  ring: {
    things: { Hat: [-10, -40], Shirt: [26, 4], Shoes: [-28, 4], Bag: [28.6, -40] },
    people: { Ada: [4, -16.5], Ben: [-1, 4], Cem: [-26, -18], Dan: [29, -25] },
  },
  levels: {
    things: { Hat: [6, -43], Shirt: [23, 7], Shoes: [-22, -18], Bag: [28.6, -40] },
    people: { Ada: [18, -17.2], Ben: [-6, 2], Cem: [-24, -32.4], Dan: [29, -25] },
  },
  card: { size: [19, 9.4], radius: 1.7, words: 5 },
  pill: { size: [15, 7.6], words: 4.6 },
  arm: { thin: 0.7, thick: 1.8, head: [2.6, 2.8], gap: 1.1 },
  band: 8.4,
  floor: { ends: [-37.6, 38], below: 1, number: 5 },
  list: { title: [-37.4, 18.4], at: [-37.4, 25.6], next: [18.6, 0], size: 6 },
  pills: { at: [-37.4, 37], height: 7.4, room: 3, gap: 1.8, size: 4.4 },
  note: [-37.4, 45.6 + note.size * 0.3],
};
