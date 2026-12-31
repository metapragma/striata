/**
 * The places of the picture, in its two forms. The machines are in one large row, or in
 * two small rows one below the other. What a side says is below the machines of this side.
 */
import type { LabelStyle, Place } from "../../../math/drawing";

/** A text: the place of its baseline, its end that is there, and its size. */
export interface TextAt {
  readonly at: Place;
  readonly anchor: "start" | "middle" | "end";
  readonly size: number;
  readonly style: LabelStyle;
}
const textAt = (
  x: number,
  y: number,
  size: number,
  anchor: TextAt["anchor"] = "start",
  style: LabelStyle = "name",
): TextAt => ({ at: [x, y], size, anchor, style });

/** The places of the machines in a row. */
export interface Places {
  /** The left end of the first machine if there is no cut, and from one machine to the next one. */
  readonly left: number;
  readonly pitch: number;
  readonly size: readonly [width: number, height: number];
  /** How far a cut puts the two sides apart. */
  readonly gap: number;
  /** The base on a machine: from its left end, and from its top to the baseline. */
  readonly word: { readonly x: number; readonly down: number; readonly size: number };
}

export interface Form {
  readonly radius: number;
  /** The space of a machine around its copy. */
  readonly rim: number;
  /** The space of the band around the machines. */
  readonly edge: number;
  readonly one: Places & { readonly top: number };
  readonly two: Places & {
    /** The top of the upper row, and from one row to the next one. */
    readonly top: number;
    readonly down: number;
    /** For the upper row. */
    readonly head: TextAt;
    readonly newest: TextAt;
    /** `isSentence`: the words name the answer too, because the answer is far away. */
    readonly verdict: TextAt & { readonly isSentence: boolean };
  };
  /** What a side says: the top for one row and for two rows. */
  readonly says: {
    readonly top: { readonly one: number; readonly two: number };
    readonly height: number;
    readonly size: number;
    /** "no answer" in one line, or in two lines if a side with one machine is too small for it. */
    readonly lines: readonly { readonly words: string; readonly down: number }[];
    readonly noAnswer: number;
  };
  /** From the top of the machines to the baseline of the write above them. */
  readonly write: { readonly up: number; readonly size: number };
  readonly count: { readonly y: number; readonly size: number };
  readonly cover: { readonly size: number };
  readonly newest: TextAt;
  /** Half of the width of the area that cuts a connection, if the connection is not cut yet. */
  readonly reach: number;
}

export const WIDE: Form = {
  radius: 2,
  rim: 1.2,
  edge: 2.6,
  one: {
    left: -75.6,
    pitch: 31.2,
    size: [26.4, 22],
    gap: 10,
    top: -17,
    word: { x: 3, down: 13.6, size: 8 },
  },
  two: {
    left: -48.4,
    pitch: 20.6,
    size: [17.8, 16],
    gap: 9,
    top: -25.4,
    down: 28,
    word: { x: 1.7, down: 10, size: 6.2 },
    head: textAt(-81.78, -19.6, 3.56, "start", "note"),
    newest: textAt(-81.78, -11.4, 9.4),
    verdict: { ...textAt(64, -15.2, 6.4), isSentence: false },
  },
  says: {
    top: { one: 19.4, two: 30.6 },
    height: 14,
    size: 7.4,
    lines: [{ words: "no answer", down: 8.7 }],
    noAnswer: 5.4,
  },
  write: { up: 3.6, size: 4.9 },
  count: { y: 14.4, size: 6.2 },
  cover: { size: 13 },
  newest: textAt(-81.78, 45, 8.4),
  reach: 3.6,
};

export const TALL: Form = {
  radius: 1.6,
  rim: 0.5,
  edge: 1.2,
  one: {
    left: -36.8,
    pitch: 15.3,
    size: [12.4, 22],
    gap: 3.8,
    top: -32,
    word: { x: 1, down: 13, size: 4.4 },
  },
  two: {
    left: -36.8,
    pitch: 15.3,
    size: [12.4, 15],
    gap: 3.8,
    top: -32.6,
    down: 34,
    word: { x: 1, down: 9.2, size: 4.4 },
    head: textAt(-38.6, -36.4, 3.6, "start", "note"),
    newest: textAt(6.4, -36.4, 7, "end"),
    verdict: { ...textAt(-38.6, -11.6, 5.4), isSentence: true },
  },
  says: {
    top: { one: 3, two: 26 },
    height: 14,
    size: 4.6,
    lines: [
      { words: "no", down: 6.2 },
      { words: "answer", down: 10.8 },
    ],
    noAnswer: 3.5,
  },
  write: { up: 3, size: 4.1 },
  count: { y: -3, size: 4.4 },
  cover: { size: 13 },
  newest: textAt(-38.6, 29, 7),
  reach: 4,
};
