/**
 * The places of the picture, in its two forms. Each machine is a column: its copy
 * is above, and what the reader got from it is below.
 */

import { type Spot, spot } from "../../../math/cards";
import { LABEL_STYLES, type Place } from "../../../math/drawing";

interface Tile {
  readonly top: number;
  readonly height: number;
  readonly base: Spot;
  readonly version: Spot;
}

export interface Form {
  /** The left end of the first tile, and from one tile to the next one. */
  readonly left: number;
  readonly pitch: number;
  readonly width: number;
  readonly radius: number;
  /** The space of a machine around its copy. */
  readonly rim: number;
  /** The space of a strip around its tiles. */
  readonly edge: number;
  readonly copy: Tile;
  readonly read: Tile;
  /** The word on a machine that is off or locked, from the top of the copy to its baseline. */
  readonly off: Spot;
  readonly names: {
    readonly copy: Place;
    readonly read: Place;
    readonly size: number;
  };
  readonly said: { readonly at: Place; readonly size: number };
  readonly answer: { readonly at: Place; readonly size: number };
}

const { name } = LABEL_STYLES;

export const WIDE: Form = {
  left: -56,
  pitch: 28.2,
  width: 25.8,
  radius: 2,
  rim: 1.2,
  edge: 2.4,
  copy: {
    top: -22,
    height: 21,
    base: spot(2, 12.6, "name", 6.2),
    version: spot(2, 12.6, "count", 7, "end"),
  },
  read: {
    top: 7.6,
    height: 15.4,
    base: spot(2, 9.8, "name", 6.2),
    version: spot(2, 9.8, "count", 7, "end"),
  },
  off: spot(2, 18, "note", LABEL_STYLES.note.size),
  names: { copy: [-81.78, -9.3], read: [-81.78, 17.5], size: name.size },
  said: { at: [-81.78, 43.6], size: 8.4 },
  answer: { at: [82.2, 44.6], size: 15 },
};

export const TALL: Form = {
  left: -38.9,
  pitch: 15.7,
  width: 15,
  radius: 1.8,
  rim: 0.35,
  edge: 1,
  copy: {
    top: -38,
    height: 25,
    base: spot(1.4, 8.6, "name", 4.9),
    version: spot(1.4, 18, "count", 7.6, "end"),
  },
  read: {
    top: -4,
    height: 20,
    base: spot(1.4, 8, "name", 4.9),
    version: spot(1.4, 16.6, "count", 7.6, "end"),
  },
  off: spot(1.4, 22.6, "note", 3.2),
  names: { copy: [-38.6, -41.4], read: [-38.6, 21.6], size: 5 },
  said: { at: [-38.6, 35], size: 6 },
  answer: { at: [38.6, 47], size: 12 },
};
