/**
 * The places of the picture, in its two forms. Wide: the machines are at the left and
 * the desk is at the right. Tall: the machines are above, and the desk is below.
 */

import { type Spot, spot } from "../../../math/cards";
import type { Place } from "../../../math/drawing";
import type { Machine, Past } from "./commit";

type Size = readonly [width: number, height: number];

export interface Form {
  readonly radius: number;
  /** The space of a card around a tile. */
  readonly rim: number;
  readonly machine: {
    readonly size: Size;
    /** Each machine alone, and the three of them on one card. */
    readonly apart: Readonly<Record<Machine, Place>>;
    readonly together: Readonly<Record<Machine, Place>>;
    readonly name: Spot;
    readonly word: Spot;
    readonly lock: Spot;
    /** The end of a message, from the upper left corner of the tile. */
    readonly port: Place;
  };
  /** The card of the machines that are still there. */
  readonly card: {
    readonly at: Place;
    readonly size: Size;
    readonly heading: Spot;
    readonly port: Place;
  };
  readonly page: {
    readonly size: Size;
    readonly together: Place;
    readonly apart: Readonly<Record<Past, Place>>;
    readonly heading: Spot;
    /** The line that the desk has written, from the upper left corner of the page. */
    readonly line: { readonly at: Place; readonly size: Size };
    readonly word: Spot;
    /** What an action does to this past, from the upper left corner of the page. */
    readonly mark: Spot;
    readonly port: Place;
  };
  /** The card with five desks. */
  readonly group: {
    readonly at: Place;
    readonly size: Size;
    /** From one line to the next one, and the height of a line. */
    readonly pitch: number;
    readonly height: number;
    readonly port: Place;
  };
  /** The way of a line from the machines to the desk. */
  readonly leaves: "sideways" | "down";
  readonly time: {
    /** `isDeskCrossing`: the way of the name "desk" to its line crosses the other names. */
    readonly names: {
      readonly x: number;
      readonly size: number;
      readonly isDeskCrossing: boolean;
    };
    readonly desk: number;
    readonly lanes: Readonly<Record<Machine, number>>;
    /** The first event, from one event to the next one, and the end of the lines. */
    readonly left: number;
    readonly pitch: number;
    readonly end: number;
    readonly label: { readonly up: number; readonly size: number };
    readonly band: readonly [top: number, bottom: number];
    /** The line of the moment. Cut: it leaves room for the words above each line in time. */
    readonly now: { readonly top: number; readonly size: number; readonly isCut: boolean };
  };
  readonly answer: { readonly at: Place; readonly size: number };
}

export const WIDE: Form = {
  radius: 1.8,
  rim: 1.2,
  machine: {
    size: [62, 10.4],
    apart: { flight: [-83.2, -17.8], hotel: [-83.2, 1.2], car: [-83.2, 20.2] },
    together: { flight: [-83.2, -10.2], hotel: [-83.2, 1.2], car: [-83.2, 12.6] },
    name: spot(2, 7, "value", 5.4),
    word: spot(2, 7, "value", 5.4, "end"),
    lock: spot(22, 6.4, "note", 3.56),
    port: [62, 5.2],
  },
  card: {
    at: [-84.4, -20],
    size: [64.4, 44.2],
    heading: spot(3.2, 7, "value", 5.4),
    port: [64.4, 26.4],
  },
  page: {
    size: [46, 20.4],
    together: [14, -7.6],
    apart: { nothing: [14, -29.4], commit: [14, -7.6], abort: [14, 14.2] },
    heading: spot(3.2, 6.5, "value", 5.4),
    line: { at: [1.2, 8.8], size: [43.6, 10.4] },
    word: spot(3.2, 15.8, "value", 5.4),
    mark: spot(50, 16.2, "value", 6.4),
    port: [0, 14],
  },
  group: { at: [14, -26.2], size: [46, 58], pitch: 9.8, height: 8.8, port: [0, 32.6] },
  leaves: "sideways",
  time: {
    names: { x: -81.78, size: 5.6, isDeskCrossing: false },
    desk: -14,
    lanes: { flight: -0.5, hotel: 13, car: 26.5 },
    left: -52,
    pitch: 17.8,
    end: 84,
    label: { up: 3.2, size: 3.56 },
    band: [-22.5, 30.5],
    now: { top: -24.5, size: 4.8, isCut: false },
  },
  answer: { at: [-81.78, 45.4], size: 15 },
};

export const TALL: Form = {
  radius: 1.8,
  rim: 0.7,
  machine: {
    size: [25, 22],
    apart: { flight: [-38.9, -37], hotel: [-12.5, -37], car: [13.9, -37] },
    together: { flight: [-38.9, -37], hotel: [-12.5, -37], car: [13.9, -37] },
    name: spot(1.8, 7.4, "value", 5.6),
    word: spot(1.8, 14.2, "value", 4.3),
    lock: spot(1.8, 19.6, "note", 3.2),
    port: [12.5, 22],
  },
  card: {
    at: [-39.7, -47.4],
    size: [79.4, 33.2],
    heading: spot(2.6, 6.8, "value", 5.4),
    port: [39.7, 33.2],
  },
  page: {
    size: [25, 20.4],
    together: [-12.5, 3],
    apart: { nothing: [-38.9, 3], commit: [-12.5, 3], abort: [13.9, 3] },
    heading: spot(1.8, 6.4, "value", 5.4),
    line: { at: [0.9, 9], size: [23.2, 10.5] },
    word: spot(1.8, 15.9, "value", 5),
    mark: spot(1.8, 26.6, "value", 5.6),
    port: [12.5, 0],
  },
  group: { at: [-20, 1], size: [40, 46.8], pitch: 7.5, height: 6.7, port: [20, 0] },
  leaves: "down",
  time: {
    names: { x: -38.6, size: 5.2, isDeskCrossing: true },
    desk: -29,
    lanes: { flight: -14, hotel: 1, car: 16 },
    left: -20,
    pitch: 7.4,
    end: 38,
    label: { up: 2.8, size: 3.1 },
    band: [-37, 20],
    now: { top: -39, size: 4.6, isCut: true },
  },
  answer: { at: [-38.6, 45], size: 12 },
};
