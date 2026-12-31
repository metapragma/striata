/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES } from "../../../math/drawing";

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  /** The left end of the first use. The last use ends at `half`. */
  readonly left: number;
  /** The top of the first line, the height of a line, and the space between two lines. */
  readonly top: number;
  readonly line: number;
  readonly space: number;
  /** The size of the number of a use, and of the name of a line. */
  readonly number: number;
  /** The words before the number of a block at the left end. */
  readonly name: string;
  /** The words at the first use, and on its bar. */
  readonly words: { readonly disk: string; readonly memory: string };
  readonly small: number;
  /** The baseline of the number of the use that is now. */
  readonly now: number;
  readonly count: { readonly y: number; readonly size: number };
  /** The places of the memory: small boxes in a row, with their name before them. */
  readonly places: {
    readonly left: number;
    readonly top: number;
    readonly size: readonly [width: number, height: number];
    readonly gap: number;
  };
  readonly note: number;
}

const SMALL = LABEL_STYLES.note.size;

export const WIDE: Form = {
  half: -CAPTION[0],
  left: -64.5,
  top: -26,
  line: 7.6,
  space: 0.9,
  number: 4.2,
  name: "block ",
  words: { disk: "from the disk", memory: "in memory" },
  small: SMALL,
  now: 29.6,
  count: { y: 42.4, size: LABEL_STYLES.title.size },
  places: { left: 45.8, top: 37.2, size: [5.2, 5.2], gap: 0.95 },
  note: 48.4,
};

export const TALL: Form = {
  half: 38,
  left: -32,
  top: -47,
  line: 9.6,
  space: 0.9,
  number: 3.4,
  name: "",
  words: { disk: "from disk", memory: "stays" },
  small: 3.1,
  now: 19.6,
  count: { y: 41, size: 9 },
  places: { left: -0.6, top: 24.4, size: [5.6, 5.6], gap: 1 },
  note: 48.4,
};
