/** The places of the picture: the line, the room, the way out, and below them the bench. */
import { CAPTION, type Place } from "../../../math/drawing";
import type { ArrowForm } from "../../../math/outline";
import type { PillForm } from "../../../math/parts";
import type { Person } from "./bakery";
import type { NoteId } from "./film";

/** A place with its name: the left end, the right end, the top and the bottom. */
export interface Area {
  readonly box: readonly [left: number, right: number, top: number, bottom: number];
  readonly name: Place;
}

export interface Form {
  readonly line: Area;
  readonly room: Area;
  readonly out: Area;
  /** `cut`: the end of the bench for customers, and the start of the bench for bakers. */
  readonly bench: Area & { readonly cut: readonly [end: number, start: number] };
  readonly radius: number;
  readonly person: {
    readonly size: readonly [width: number, height: number];
    readonly word: number;
  };
  /** The middle of a person inside. */
  readonly inside: Place;
  /** The way from the room to the bench turns here, so nobody walks through a person. */
  readonly aside: Place;
  /** The first place in the line, and the way from one place to the next one. */
  readonly first: Place;
  readonly next: number;
  /** The places on the bench. */
  readonly seats: Readonly<Record<Person, number>>;
  readonly bed: number;
  /** The places of the people who are out, in order. Each second one is a customer with a bread, and needs more room. */
  readonly done: readonly Place[];
  /** The way from the middle of a person to the middle of the bread, and the size of a bread. */
  readonly bread: {
    readonly over: number;
    readonly size: readonly [width: number, height: number];
  };
  /** The top of the table, its width and its thickness, and the middle of its name. */
  readonly table: {
    readonly y: number;
    readonly size: readonly [width: number, height: number];
    readonly name: Place;
  };
  /** The way of a call: from the person inside to the height above the bench, and then to a side of the sleeper. */
  readonly call: {
    readonly way: readonly Place[];
    readonly side: number;
    readonly arrow: ArrowForm;
  };
  readonly pills: PillForm;
  /** The row of the visits after the call: its name, the first place and the way to the next one. */
  readonly visits: { readonly name: Place; readonly first: Place; readonly next: number };
  readonly code: { readonly at: Place; readonly size: number };
  /** The start of a note, and the way to its second line. Null: it has only one line. */
  readonly notes: Readonly<Record<NoteId, { readonly at: Place; readonly line: number | null }>>;
}

const LEFT = CAPTION[0];

export const WIDE: Form = {
  line: { box: [LEFT, -16, -9, 11], name: [LEFT, -11.4] },
  room: { box: [-11, 43, -25, 11], name: [-11, -27.2] },
  out: { box: [48, -LEFT, -25, 36], name: [48, -27.2] },
  bench: { box: [LEFT, 43, 19, 36], name: [LEFT, 16.6], cut: [-15, -12] },
  radius: 1.8,
  person: { size: [19, 10], word: 5.11 },
  inside: [16, 4.6],
  aside: [-7, 9],
  first: [-28, 4.6],
  next: -21,
  seats: { Ada: -46, Cid: -26, Dan: 9, Ben: 30 },
  bed: 29.6,
  done: [
    [65, -18.6],
    [65, -2],
    [65, 12],
    [65, 29.4],
  ],
  bread: { over: -8.2, size: [9.4, 5.4] },
  table: { y: -11.4, size: [20, 1.6], name: [16, -19.6] },
  call: {
    way: [
      [16, 10.2],
      [16, 15],
    ],
    side: 6.6,
    arrow: { width: 0.9, head: [2.2, 3.2] },
  },
  pills: { at: [LEFT, 45.4], height: 7.4, room: 3.2, gap: 2, size: 4.8 },
  visits: { name: [14.4, 46.6], first: [47.8, 45.4], next: 13.4 },
  code: { at: [LEFT, 47], size: 6.4 },
  notes: {
    names: { at: [LEFT, 46.6], line: null },
    wrong: { at: [-22, 46.6], line: null },
    order: { at: [-14, 46.6], line: null },
  },
};

export const TALL: Form = {
  // The names are at the right, where nobody walks.
  line: { box: [-38.4, 38.4, -8.4, 8], name: [16.9, -10.2] },
  room: { box: [-38.4, 0, -44.6, -15.4], name: [-38.4, -46.4] },
  out: { box: [3, 38.4, -44.6, -15.4], name: [3, -46.4] },
  bench: { box: [-38.4, 38.4, 15.4, 29.8], name: [16.9, 13.4], cut: [0.6, 1.8] },
  radius: 1.5,
  person: { size: [15, 8.6], word: 4.4 },
  inside: [-28, -21],
  aside: [4, -21],
  first: [-28, 2.4],
  next: 22,
  seats: { Ada: -7, Cid: -22.4, Dan: 9.4, Ben: 29 },
  bed: 24.6,
  done: [
    // From the right to the left, so nobody walks through a person who is out.
    [29.4, -34.6],
    [12, -34.6],
    [29.4, -20.2],
    [12, -20.2],
  ],
  bread: { over: -7, size: [7.6, 4.6] },
  table: { y: -34.4, size: [16, 1.4], name: [-19.2, -41.4] },
  call: {
    // At the right of the first person in the line, so it hides neither this person nor the name of the line.
    way: [
      [-19.7, -21],
      [-17, -21],
      [-17, 11.7],
    ],
    side: 5.4,
    arrow: { width: 0.8, head: [1.8, 2.8] },
  },
  pills: { at: [-38.4, 45.6], height: 7, room: 2.8, gap: 1.6, size: 4 },
  visits: { name: [-38.4, 38.8], first: [-5, 37.8], next: 15 },
  code: { at: [-38.4, 36.6], size: 5.4 },
  notes: {
    names: { at: [-38.4, 40], line: 5 },
    wrong: { at: [-38.4, 42.4], line: null },
    order: { at: [-38.4, 42.4], line: null },
  },
};
