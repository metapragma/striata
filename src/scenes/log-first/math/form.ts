/** The places of the picture, in the wide form and in the form for a phone. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { LineForm, PageForm } from "../../../math/recovery/parts";

/** The memory or the disk: a room with a place for the note and a place for the page. */
export interface RoomForm {
  readonly size: readonly [width: number, height: number];
  readonly note: LineForm;
  /** From the middle of the room to the middle of the note, and to the middle of the page. */
  readonly noteAt: Place;
  readonly page: PageForm;
  readonly pageAt: Place;
}

/** The words beside a way in the square. */
interface WayWords {
  readonly at: Place;
  readonly anchor: "start" | "middle" | "end";
}

export interface Form {
  readonly room: RoomForm;
  readonly memory: Place;
  readonly disk: Place;
  readonly names: {
    readonly memory: Place;
    readonly disk: Place;
    readonly size: number;
    /** True if a note on its way down goes over the name of the disk. */
    readonly inWay: boolean;
  };
  /**
   * What can have happened before the crash. Each story ends with the price that is
   * on the disk now: this is its right edge, from the middle of the page.
   */
  readonly pasts: {
    readonly y: number;
    readonly size: number;
    readonly old: number;
    readonly new: number;
  };
  /** The price after the repair, above the page of the disk. */
  readonly result: { readonly y: number; readonly size: number };
  readonly small: RoomForm;
  /** The words in the place of a note that is not there. */
  readonly noNote: { readonly large: number; readonly small: number };
  /** The middle of each of the four disks. */
  readonly corners: readonly [Place, Place, Place, Place];
  readonly ways: {
    readonly page: readonly [WayWords, WayWords];
    readonly note: readonly [WayWords, WayWords];
    readonly size: number;
    /**
     * 0: a way across is a straight line between two disks. If there is no room between
     * them, the way goes around: over the upper disks, or below the lower ones, at this distance.
     */
    readonly around: number;
  };
  /** The place of a note below the two rooms, and below the four disks. */
  readonly notes: { readonly at: Place; readonly low: Place; readonly size: number };
  readonly power: {
    readonly at: Place;
    readonly size: readonly [width: number, height: number];
    readonly words: number;
  };
}

const { name, note, big } = LABEL_STYLES;
const LEFT = CAPTION[0];

const ROOM_X = 16.25;
export const WIDE: Form = {
  room: {
    size: [136.5, 26],
    note: { width: 72, height: 13.4, nameSize: note.size, size: 7.4, pad: 5.6 },
    noteAt: [-19.75, 0],
    page: {
      width: 27,
      height: 21,
      nameSize: note.size,
      nameUp: 6,
      numberDown: 2.6,
      numberSize: 10.4,
    },
    pageAt: [42.25, 0],
  },
  memory: [ROOM_X, -13],
  disk: [ROOM_X, 18.5],
  names: { memory: [LEFT, -13], disk: [LEFT, 18.5], size: name.size, inWay: false },
  pasts: { y: -13, size: 8, old: -15.5, new: 26 },
  result: { y: -13, size: big.size },
  small: {
    size: [67.5, 24],
    note: { width: 44, height: 9, nameSize: 2.9, size: 4.3, pad: 3 },
    noteAt: [-8.75, 0],
    page: {
      width: 15,
      height: 16.4,
      nameSize: 2.9,
      nameUp: 4.8,
      numberDown: 2,
      numberSize: 7.4,
    },
    pageAt: [23.25, 0],
  },
  noNote: { large: 4.2, small: 3.3 },
  corners: [
    [-48.03, -12],
    [50.75, -12],
    [-48.03, 26],
    [50.75, 26],
  ],
  ways: {
    page: [
      { at: [1.36, -16], anchor: "middle" },
      { at: [47.75, 7], anchor: "end" },
    ],
    note: [
      { at: [-45.03, 7], anchor: "start" },
      { at: [1.36, 22], anchor: "middle" },
    ],
    size: note.size,
    around: 0,
  },
  notes: { at: [LEFT, 38.6], low: [LEFT, 45], size: note.size },
  power: { at: [ROOM_X, 40.6], size: [46, 9], words: 5.1 },
};

export const TALL: Form = {
  room: {
    size: [77, 30],
    note: { width: 47.5, height: 11, nameSize: 2.9, size: 4.8, pad: 3.4 },
    noteAt: [-11.75, 0],
    page: {
      width: 21,
      height: 21,
      nameSize: 2.9,
      nameUp: 6.2,
      numberDown: 2.4,
      numberSize: 9.4,
    },
    pageAt: [25, 0],
  },
  memory: [0, -25],
  disk: [0, 15],
  names: { memory: [-38, -43.6], disk: [-38, -3.8], size: 5.4, inWay: true },
  pasts: { y: -25, size: 5.2, old: -15.5, new: 13.5 },
  result: { y: -25, size: 16 },
  small: {
    size: [35, 28],
    note: { width: 31.4, height: 7.6, nameSize: 0, size: 3.95, pad: 2.3 },
    noteAt: [0, -8.4],
    page: {
      width: 15,
      height: 15,
      nameSize: 2.9,
      nameUp: 4.5,
      numberDown: 1.8,
      numberSize: 7,
    },
    pageAt: [0, 4.7],
  },
  noNote: { large: 3.2, small: 2.9 },
  corners: [
    [-21.6, -21.5],
    [21.6, -21.5],
    [-21.6, 20],
    [21.6, 20],
  ],
  ways: {
    page: [
      { at: [0, -42.8], anchor: "middle" },
      { at: [20, -0.75], anchor: "end" },
    ],
    note: [
      { at: [-20, -0.75], anchor: "start" },
      { at: [0, 41.2], anchor: "middle" },
    ],
    size: 3.1,
    around: 4.4,
  },
  notes: { at: [-38, 34.6], low: [-38, 46.6], size: 3.1 },
  power: { at: [0, 38.4], size: [40, 8.4], words: 4.8 },
};
