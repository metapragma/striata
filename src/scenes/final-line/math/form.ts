/**
 * The places of the picture, in its two forms. Each machine has a row: its name, its
 * list, and a note. Wide: the note is at the right of the list. Tall: it is below the list.
 */
import { type Spot, spot } from "../../../math/cards";
import type { LabelStyle, Place } from "../../../math/drawing";
import { MACHINES } from "./raft";

interface TextAt {
  /** From the left end of the box and from its top to the baseline. */
  readonly at: Place;
  readonly size: number;
}

export interface Form {
  /** The top of the first row, and from one row to the next one. */
  readonly top: number;
  readonly down: number;
  readonly height: number;
  readonly radius: number;
  readonly name: { readonly left: number; readonly width: number; readonly word: TextAt };
  readonly line: {
    readonly left: number;
    readonly pitch: number;
    readonly width: number;
    /** The pilot is at the left end of the line, and the number at its right end. */
    readonly pilot: Spot;
    readonly number: Spot;
  };
  /** From the left side of the picture and from the top of the row to the baseline. */
  readonly note: TextAt & { readonly style: LabelStyle };
}

export const WIDE: Form = {
  top: -27.4,
  down: 14.9,
  height: 12.8,
  radius: 1.8,
  name: { left: -81.8, width: 10.4, word: { at: [5.2, 8.7], size: 7 } },
  line: {
    left: -69.6,
    pitch: 24.6,
    width: 23.2,
    pilot: spot(2.2, 8.6, "name", 6.4),
    number: spot(2.2, 8.6, "count", 6.4, "end"),
  },
  note: { at: [31.6, 8.5], size: 5.6, style: "value" },
};

export const TALL: Form = {
  top: -48.4,
  down: 19.2,
  height: 12,
  radius: 1.6,
  name: { left: -38.8, width: 7.4, word: { at: [3.7, 8], size: 5.8 } },
  line: {
    left: -30.2,
    pitch: 17.4,
    width: 16.6,
    pilot: spot(1.4, 7.8, "name", 5),
    number: spot(1.4, 7.8, "count", 5, "end"),
  },
  note: { at: [-30, 16.5], size: 4.6, style: "value" },
};

/** The top of a row. The first row is 0. */
export const topOf = ({ top, down }: Form, row: number): number => top + row * down;
export const rowOf = (machine: (typeof MACHINES)[number]): number => MACHINES.indexOf(machine);
