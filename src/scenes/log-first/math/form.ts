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
  readonly names: { readonly memory: Place; readonly disk: Place; readonly size: number };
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
  /** The middle of each of the four disks. */
  readonly corners: readonly [Place, Place, Place, Place];
  readonly ways: {
    readonly page: readonly [WayWords, WayWords];
    readonly note: readonly [WayWords, WayWords];
    readonly size: number;
  };
  readonly notes: { readonly at: Place; readonly size: number };
  readonly power: {
    readonly at: Place;
    readonly size: readonly [width: number, height: number];
    readonly words: number;
  };
}

const { name, note, big } = LABEL_STYLES;

const ROOM_X = 16.25;
export const WIDE: Form = {
  room: {
    size: [136.5, 27],
    note: { width: 72, height: 13.4, nameSize: note.size, size: 7.4, pad: 5.6 },
    noteAt: [-19.75, 0],
    page: {
      width: 27,
      height: 21.8,
      nameSize: note.size,
      nameUp: 6.2,
      numberDown: 2.6,
      numberSize: 10.4,
    },
    pageAt: [42.25, 0],
  },
  memory: [ROOM_X, -10.5],
  disk: [ROOM_X, 22.5],
  names: { memory: [CAPTION[0], -10.5], disk: [CAPTION[0], 22.5], size: name.size },
  pasts: { y: -10.5, size: 8, old: -10.5, new: 28.5 },
  result: { y: -9.5, size: big.size },
  small: {
    size: [64, 24],
    note: { width: 38, height: 9, nameSize: 0, size: 4.7, pad: 3 },
    noteAt: [-9.6, 0],
    page: {
      width: 16,
      height: 16.4,
      nameSize: 2.9,
      nameUp: 4.8,
      numberDown: 2,
      numberSize: 7.6,
    },
    pageAt: [20.6, 0],
  },
  corners: [
    [-49.8, -12],
    [52.5, -12],
    [-49.8, 27],
    [52.5, 27],
  ],
  ways: {
    page: [
      { at: [1.35, -16], anchor: "middle" },
      { at: [49.5, 7.5], anchor: "end" },
    ],
    note: [
      { at: [-46.8, 7.5], anchor: "start" },
      { at: [1.35, 23], anchor: "middle" },
    ],
    size: note.size,
  },
  notes: { at: [CAPTION[0], 46], size: note.size },
  power: { at: [ROOM_X, 43.4], size: [46, 9], words: 5.1 },
};

export const TALL: Form = {
  room: {
    size: [77, 26],
    note: { width: 48.5, height: 10.4, nameSize: 2.9, size: 4.8, pad: 3.4 },
    noteAt: [-10.75, 0],
    page: {
      width: 19,
      height: 19,
      nameSize: 2.9,
      nameUp: 5.6,
      numberDown: 2.2,
      numberSize: 8.6,
    },
    pageAt: [25.6, 0],
  },
  memory: [0, -26],
  disk: [0, 13.5],
  names: { memory: [-38, -43.4], disk: [-38, -3.9], size: 5.4 },
  pasts: { y: -22, size: 5.2, old: -13.5, new: 13 },
  result: { y: -22, size: 15 },
  small: {
    size: [35, 31],
    note: { width: 31.4, height: 7.6, nameSize: 0, size: 3.95, pad: 2.3 },
    noteAt: [0, -9.6],
    page: {
      width: 15,
      height: 16,
      nameSize: 2.9,
      nameUp: 4.8,
      numberDown: 1.8,
      numberSize: 7.2,
    },
    pageAt: [0, 4.4],
  },
  corners: [
    [-21.6, -26],
    [21.6, -26],
    [-21.6, 19.5],
    [21.6, 19.5],
  ],
  ways: {
    page: [
      { at: [0, -45.4], anchor: "middle" },
      { at: [20, -3.25], anchor: "end" },
    ],
    note: [
      { at: [-20, -3.25], anchor: "start" },
      { at: [0, 38.4], anchor: "middle" },
    ],
    size: 3.1,
  },
  notes: { at: [-38, 46.5], size: 3.1 },
  power: { at: [0, 38], size: [40, 8.4], words: 4.8 },
};
