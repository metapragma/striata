/**
 * The places of the two forms of the picture: a wide one, and a tall one for a
 * phone. All numbers are in hundredths of the picture height. The lists go up past
 * one fixed line: the memory, where the walk compares two rows.
 */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";
import { type TablesLook, tallLook, wideLook } from "../../../math/shots/looks";
import type { ChoicesForm, CountForm, Spot } from "../../../math/shots/parts";
import type { Side } from "./tables";

export interface Form {
  readonly look: TablesLook;
  /** The left end of the rows of each table. */
  readonly x: Readonly<Record<Side, number>>;
  /** The upper edge of the first row, before and after the walk. */
  readonly top: number;
  /** From the upper edge of a table up to the baseline of its name, and of the names of its columns. */
  readonly namesUp: number;
  readonly headsUp: number;
  readonly nameSize: number;
  readonly headSize: number;
  readonly memory: {
    /** The middle of the height of the two rows that the walk compares. */
    readonly y: number;
    /** How far the surface goes over the rows. */
    readonly rim: number;
    /** The space between the rows in the memory and the other rows. */
    readonly apart: number;
    readonly left: number;
    readonly word: number;
    readonly size: number;
  };
  /** The size of the comparison between the two rows. */
  readonly sign: number;
  /** The number of the step, the words below it, and its note. */
  readonly count: CountForm;
  /** The choices of the person, and the number below them or beside them. */
  readonly chips: ChoicesForm & { readonly count: Spot; readonly words: Spot };
  /** The size of an id that an operator writes. */
  readonly result: number;
}

/** The same rows with less space between them. Each list needs room above and below the memory. */
const withPitch = (look: TablesLook, pitch: number): TablesLook => ({
  ...look,
  left: { ...look.left, height: pitch - look.slit },
  right: { ...look.right, height: pitch - look.slit },
  pitch,
});

export const WIDE: Form = {
  look: withPitch(wideLook("language"), 5.2),
  x: { left: -50, right: 0 },
  top: -13,
  namesUp: 6.7,
  headsUp: 2.3,
  nameSize: LABEL_STYLES.name.size,
  headSize: 2.7,
  memory: { y: 18.2, rim: 1.5, apart: 3, left: -83.6, word: CAPTION[0], size: 4.4 },
  sign: 19.6,
  count: {
    at: [48.4, 10],
    size: 42,
    words: { at: [49, 18.4], size: 5.6 },
    line: 6.2,
    notes: { at: [49, 34], size: LABEL_STYLES.data.size },
    noteLine: 4.5,
  },
  chips: {
    at: [49, -24],
    size: [31, 7],
    pitch: 8,
    text: 4.1,
    count: { at: [48.4, 38], size: 32 },
    words: { at: [49, 45.4], size: 4.9 },
  },
  result: 6.4,
};

export const TALL: Form = {
  look: tallLook("language"),
  x: { left: -24.5, right: 10.5 },
  top: -40.4,
  namesUp: 4.9,
  headsUp: 1.2,
  nameSize: 5,
  headSize: 2.5,
  memory: { y: -13, rim: 0.9, apart: 1.6, left: -39.4, word: -38, size: 3.1 },
  sign: 12,
  count: {
    at: [-36, 36],
    size: 32,
    words: { at: [-35.6, 42.6], size: 4.4 },
    line: 5,
    notes: { at: [-2, 18], size: 2.9 },
    noteLine: 4.2,
  },
  chips: {
    at: [-38, -4],
    size: [31, 6.6],
    pitch: 7.4,
    text: 3.5,
    count: { at: [4, 20], size: 32 },
    words: { at: [4.4, 26.6], size: 4.4 },
  },
  result: 4.6,
};
