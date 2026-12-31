/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

export interface Form {
  /** The boxes of the persons: the left end of the writers and of the readers, their size, and the way down. */
  readonly boxes: {
    readonly writers: number;
    readonly readers: number;
    readonly top: number;
    readonly size: readonly [width: number, height: number];
    readonly pitch: number;
  };
  /** The post of a writer and the copies of a reader: their size, the space beside them, and the way down. */
  readonly post: { readonly size: number; readonly room: number; readonly pitch: number };
  /** The words in a box: from its left end or from the copies, and down to the two baselines. */
  readonly words: {
    readonly room: number;
    readonly name: number;
    readonly work: number;
    readonly down: readonly [name: number, work: number];
    /** The words after the number of posts and of reads. */
    readonly after: string;
  };
  /** The lines: the width of one trip in a day, the width of a trip now, and of a line without a trip. */
  readonly line: { readonly trip: number; readonly now: number; readonly idle: number };
  /** The number of trips at the end of a line, beside the one who pays: its size, and its place. */
  readonly count: { readonly size: number; readonly width: number };
  /** The large number, and its words. */
  readonly total: {
    readonly at: Place;
    readonly size: number;
    readonly anchor: "start" | "end";
    readonly words: Place;
    readonly small: number;
  };
  readonly note: { readonly at: Place; readonly size: number };
  /** The number of a post. */
  readonly number: number;
}

const [LEFT] = CAPTION;

export const WIDE: Form = {
  boxes: { writers: LEFT, readers: 15, top: -27, size: [32, 19.5], pitch: 23 },
  post: { size: 5, room: 1.8, pitch: 6 },
  words: { room: 2.6, name: 6.6, work: 3.3, down: [9, 14.6], after: " a day" },
  line: { trip: 0.42, now: 1, idle: 0.35 },
  count: { size: 4.8, width: 5.2 },
  total: { at: [55, 7], size: 17, anchor: "start", words: [55.4, 13], small: 4 },
  note: { at: [LEFT, 47.4], size: LABEL_STYLES.note.size },
  number: 4.2,
};

export const TALL: Form = {
  boxes: { writers: -39.5, readers: 17.4, top: -45, size: [21, 22], pitch: 25.4 },
  post: { size: 5.4, room: 1.3, pitch: 7 },
  words: { room: 1.7, name: 5.6, work: 3, down: [9.6, 15.4], after: "" },
  line: { trip: 0.42, now: 1, idle: 0.35 },
  count: { size: 4.6, width: 4.8 },
  total: { at: [-27.6, 37.4], size: 8.4, anchor: "end", words: [-26, 37.4], small: 3.6 },
  note: { at: [-39.5, 43.6], size: 2.95 },
  number: 4,
};
