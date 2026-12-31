/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";

/** The way from the middle of a graph to its nodes, before the two types join. */
interface HomeForm {
  readonly input: number;
  /** The first part, the second part, and an unknown type that is both. */
  readonly first: number;
  readonly second: number;
  readonly shared: number;
  /** The result of the right type. */
  readonly result: number;
}

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  /** The middle of the left type and of the right type, before they join. */
  readonly home: {
    readonly left: HomeForm & { x: number };
    readonly right: HomeForm & { x: number };
  };
  /** The middle of the block of the inputs, and of the lowest row, after the tops have joined. */
  readonly inputs: number;
  readonly parts: number;
  /** The lowest row never goes farther to the right. */
  readonly end: number;
  /** The middle of the three rows. */
  readonly rows: { readonly top: number; readonly input: number; readonly part: number };
  readonly tile: {
    readonly height: number;
    readonly letter: number;
    readonly int: number;
    readonly bool: number;
    readonly text: number;
  };
  /** The space between two blocks, between the tiles of a block, and around them. */
  readonly gap: number;
  readonly seam: number;
  readonly pad: number;
  /** From the middle of a function to the start of each of its two lines. */
  readonly port: number;
  /** How far a tile goes down on its way past another one, and how deep a ring goes. */
  readonly dive: number;
  readonly ring: number;
  readonly line: number;
  /** The two types as text: the left end of each, on their baselines, and what they are at the end. */
  readonly types: {
    readonly left: Place;
    readonly right: Place;
    readonly down: number;
    readonly size: number;
  };
  /** Why no type fits: in the lowest row, right of its tiles, or on a baseline below it. */
  readonly fails: { readonly side: "beside" | "below"; readonly y: number; readonly size: number };
  readonly equal: { readonly size: number; readonly top: number };
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

const NOTE = LABEL_STYLES.note.size;

export const WIDE: Form = {
  half: -CAPTION[0],
  home: {
    left: { x: -50, input: -11, first: -24, second: 7, shared: 0, result: 7 },
    right: { x: 50, input: -11, first: -24, second: 2, shared: -11, result: 16 },
  },
  inputs: -14,
  parts: 2,
  end: 37,
  rows: { top: -8, input: 9, part: 28 },
  tile: { height: 10.4, letter: 10.4, int: 13, bool: 16, text: 6.4 },
  gap: 9,
  seam: 0.7,
  pad: 1.5,
  port: 2.8,
  dive: 14,
  ring: 7.5,
  line: 0.55,
  types: { left: [CAPTION[0], -21], right: [34, -21], down: 8.6, size: 6.4 },
  fails: { side: "beside", y: 0, size: 6 },
  equal: { size: LABEL_STYLES.title.size, top: LABEL_STYLES.big.size },
  note: { y: 47.6, size: NOTE, line: null },
};

export const TALL: Form = {
  half: 38,
  home: {
    left: { x: -20, input: -5, first: -13.8, second: 5.5, shared: 0, result: 5.5 },
    right: { x: 20, input: -5, first: -13, second: 3, shared: -5, result: 12 },
  },
  inputs: -7,
  parts: 0,
  end: 38,
  rows: { top: -25, input: -9, part: 10 },
  tile: { height: 7.8, letter: 7.8, int: 9.4, bool: 11.6, text: 4.8 },
  gap: 5.6,
  seam: 0.6,
  pad: 1.1,
  port: 2.1,
  dive: 10.5,
  ring: 6,
  line: 0.5,
  types: { left: [-38, -44], right: [4, -44], down: 6, size: 3.6 },
  fails: { side: "below", y: 28, size: 5.4 },
  equal: { size: 7, top: 10 },
  note: { y: 40.4, size: 3.3, line: 4.3 },
};
