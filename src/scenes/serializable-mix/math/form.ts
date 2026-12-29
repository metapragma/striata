/**
 * The places of the picture. A groove goes along the time: from left to right in
 * the wide form, and from top to bottom in the form for a phone.
 */
import { CAPTION, LABEL_STYLES, type LabelStyle, type Place } from "../../../math/drawing";
import type { Where } from "./mix";

/** A text in a block: its place from the middle of the block, its style and its size. */
interface Text {
  readonly at: Place;
  readonly anchor: "start" | "middle" | "end";
  readonly style: LabelStyle;
  readonly size: number;
}

export interface Form {
  /** The place of a point at `along` in the direction of the time, and at `across` the grooves. */
  readonly place: (along: number, across: number) => Place;
  readonly size: (length: number, thickness: number) => readonly [width: number, height: number];
  /** The middle of each groove, across the time. */
  readonly groove: Readonly<Record<Where, number>>;
  readonly thickness: number;
  /** Where a groove starts and ends. */
  readonly ends: readonly [start: number, end: number];
  /** From the middle of a block to the middle of the next one. */
  readonly step: number;
  /** The length of a block. The rest of a step is the room for a number. */
  readonly block: number;
  readonly radius: number;
  /** The middle of the price at the end of a groove. */
  readonly price: number;
  readonly priceSize: number;
  /** The least way from the middle of the price to a step, along the time. */
  readonly priceRoom: number;
  /** The size of a number between two blocks. */
  readonly numberSize: number;
  /** From the price to the line between two equal prices. */
  readonly clear: number;
  /** The clock is here, across the time. */
  readonly clock: number;
  readonly swap: readonly [width: number, height: number];
  readonly person: Text;
  readonly change: Text;
  readonly name: Readonly<Record<Where, Text>>;
  /** The two lines below the grooves, across the time. Null: the form has no room for them. */
  readonly bar: number | null;
  /** The words "Ada first" and "then Ben". */
  readonly words: readonly [first: Place, then: Place];
  readonly wordSize: number;
  readonly note: Place;
  /** The possible answers to the question of the scene. Null: they show only below the picture. */
  readonly choices: {
    readonly at: readonly Place[];
    readonly size: readonly [number, number];
  } | null;
}

const { name, title } = LABEL_STYLES;

const START = -60;
export const WIDE: Form = {
  place: (along, across) => [along, across],
  size: (length, thickness) => [length, thickness],
  groove: { shop: -7.5, web: 18.5 },
  thickness: 22,
  ends: [START, 84.5],
  step: 30.4,
  block: 19.4,
  radius: 2.6,
  price: 73.2,
  priceSize: title.size,
  priceRoom: 7.8,
  numberSize: name.size,
  clear: 6.6,
  clock: -23.4,
  swap: [13, 6],
  person: { at: [0, -5.2], anchor: "middle", style: "note", size: 4.1 },
  change: { at: [0, 3.6], anchor: "middle", style: "count", size: 8.2 },
  name: {
    shop: { at: [CAPTION[0], -7.5], anchor: "start", style: "name", size: name.size },
    web: { at: [CAPTION[0], 18.5], anchor: "start", style: "name", size: name.size },
  },
  bar: 33.4,
  words: [
    [-24, 42.5],
    [36.8, 42.5],
  ],
  wordSize: name.size,
  note: [CAPTION[0], 43],
  choices: {
    at: [
      [-61.8, 42],
      [-18.6, 42],
      [24.6, 42],
    ],
    size: [40, 9.6],
  },
};

export const TALL: Form = {
  place: (along, across) => [across, along],
  size: (length, thickness) => [thickness, length],
  groove: { shop: -10.5, web: 22.5 },
  thickness: 31,
  ends: [-40.5, 34.5],
  step: 15,
  block: 9.4,
  radius: 1.8,
  price: 27.6,
  priceSize: 10,
  priceRoom: 4.8,
  numberSize: 5.6,
  clear: 10,
  clock: -33,
  swap: [11.5, 5],
  person: { at: [-12.8, 0], anchor: "start", style: "value", size: 5 },
  change: { at: [12.8, 0], anchor: "end", style: "count", size: 6.2 },
  name: {
    shop: { at: [-10.5, -45], anchor: "middle", style: "name", size: 6 },
    web: { at: [22.5, -45], anchor: "middle", style: "name", size: 6 },
  },
  bar: null,
  words: [
    [-20, 43.5],
    [20, 43.5],
  ],
  wordSize: 6.4,
  note: [-36.7, 43.5],
  choices: null,
};

/** The middle of a block at a time. The first time is 1. */
export function middleAt({ ends, step, block }: Form, time: number): number {
  return ends[0] + (time - 1) * step + (step - block) + block / 2;
}
