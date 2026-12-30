/**
 * The places of the two forms of the picture: a wide one, and a tall one for a
 * phone. All numbers are in hundredths of the picture height. In the wide form
 * the boxes are between the two tables. In the tall form they are below them.
 */
import { CAPTION, LABEL_STYLES, type LabelStyle, type Place } from "../../../math/drawing";
import type { Look } from "../../../math/shots/draw";
import type { PlatePart, Tone } from "../../../math/shots/shot";
import type { Column } from "../../../math/table";
import { BOXES } from "./rules";

/** The place and the size of a text that stands alone. */
export interface Spot {
  readonly at: Place;
  readonly size: number;
}

export interface Form {
  readonly look: Look;
  /** From the upper edge of a row to the upper edge of the next one. */
  readonly pitch: number;
  /** The two tables before their rows go to the boxes. The pilots first leave room for the word "memory". */
  readonly table: {
    readonly pilots: number;
    readonly pilotsBesideWord: number;
    readonly flights: number;
    readonly top: number;
    /** The baseline of the names of the tables, and of the names of the columns. */
    readonly names: number;
    readonly heads: number;
  };
  readonly boxes: {
    readonly left: number;
    readonly right: number;
    readonly top: number;
    /** The space around the rows of a box, and between two boxes. */
    readonly pad: number;
    readonly gap: number;
    readonly radius: number;
    /** The middle of the number of a box, and its size. */
    readonly label: number;
    readonly labelSize: number;
    readonly pilots: number;
    readonly flights: number;
    readonly names: number;
    readonly heads: number;
    /** The line of the division. */
    readonly division: Spot;
  };
  readonly nameSize: number;
  readonly headSize: number;
  readonly memory: {
    /** How far the surface goes over the rows. */
    readonly rim: number;
    readonly left: number;
    readonly size: number;
    /** False: there is no room for the word beside a box. */
    readonly besideBox: boolean;
  };
  /** The number of the step, and the words below it. */
  readonly count: {
    readonly at: Place;
    readonly size: number;
    readonly words: Spot;
    readonly line: number;
    readonly notes: Spot;
    readonly noteLine: number;
  };
  /** The count of the readings in the first step, and the words next to it. */
  readonly reads: { readonly number: Spot; readonly words: Spot };
  /** The rules that the person can choose. */
  readonly chips: {
    readonly pilots: Place;
    readonly flights: Place;
    readonly size: readonly [width: number, height: number];
    readonly pitch: number;
    readonly text: number;
    /** The number of the lines that leave is lower here, so that the rules have room. */
    readonly count: Spot;
    readonly words: Spot;
  };
}

type Own = Pick<Column<string>, "style" | "size" | "down">;
const own = (style: LabelStyle, size: number, down: number): Own => ({ style, size, down });
const from = (x: number, name: string, look: Own): Column<string> => ({
  name,
  x,
  anchor: "start",
  headUp: 0,
  ...look,
});
const upTo = (x: number, name: string, look: Own): Column<string> => ({
  ...from(x, name, look),
  anchor: "end",
});

const WIDE_ROW = {
  word: own("value", 4.1, 1.45),
  data: own("data", 2.7, 1.45),
  id: own("count", 5.2, 1.7),
};

export const WIDE: Form = {
  look: {
    left: {
      width: 24,
      height: 5.45,
      radius: 2.72,
      columns: [from(2.6, "name", WIDE_ROW.word), upTo(22.6, "id", WIDE_ROW.id)],
    },
    right: {
      width: 34,
      height: 5.45,
      radius: 2.72,
      columns: [
        from(1.8, "id", WIDE_ROW.id),
        from(11.6, "code", WIDE_ROW.word),
        from(23.6, "day", WIDE_ROW.data),
      ],
    },
    slit: 0.4,
    line: [0.4, 0.26],
    dot: [0.7, 0.5],
  },
  pitch: 5.85,
  table: {
    pilots: CAPTION[0],
    pilotsBesideWord: -65,
    flights: 47.78,
    top: -18,
    names: -24.67,
    heads: -20.2,
  },
  boxes: {
    left: -53.6,
    right: 43.2,
    top: -18.7,
    pad: 0.7,
    gap: 1.6,
    radius: 3.4,
    label: -48.2,
    labelSize: LABEL_STYLES.count.size,
    pilots: -42.8,
    flights: 8.5,
    names: -24.67,
    heads: -20.4,
    division: { at: [-42.8, -23.2], size: LABEL_STYLES.name.size },
  },
  nameSize: LABEL_STYLES.name.size,
  headSize: 2.7,
  memory: { rim: 1.5, left: -83.6, size: 4.4, besideBox: true },
  count: {
    at: [48.4, 10],
    size: 42,
    words: { at: [49, 18.4], size: 5.6 },
    line: 6.2,
    notes: { at: [49, 34], size: LABEL_STYLES.data.size },
    noteLine: 4.5,
  },
  reads: {
    number: { at: [48.4, 46.6], size: 14.5 },
    words: { at: [59, 46.6], size: LABEL_STYLES.value.size },
  },
  chips: {
    pilots: [CAPTION[0], -14.9],
    flights: [49, -14.9],
    size: [23.5, 7],
    pitch: 8,
    text: 4.1,
    count: { at: [48.4, 35], size: 36 },
    words: { at: [49, 42], size: 4.9 },
  },
};

const TALL_ROW = {
  word: own("value", 3.3, 1.15),
  data: own("data", 2.5, 1.15),
  id: own("count", 4, 1.3),
};

export const TALL: Form = {
  look: {
    left: {
      width: 19.5,
      height: 3.75,
      radius: 1.87,
      columns: [from(1.8, "name", TALL_ROW.word), upTo(18.4, "id", TALL_ROW.id)],
    },
    right: {
      width: 27.5,
      height: 3.75,
      radius: 1.87,
      columns: [
        from(1.4, "id", TALL_ROW.id),
        from(9.4, "code", TALL_ROW.word),
        from(19.4, "day", TALL_ROW.data),
      ],
    },
    slit: 0.3,
    line: [0.34, 0.24],
    dot: [0.6, 0.42],
  },
  pitch: 4.05,
  table: {
    pilots: -38,
    pilotsBesideWord: -24.5,
    flights: 10.5,
    top: -40.4,
    names: -44.6,
    heads: -41.6,
  },
  boxes: {
    left: -39.6,
    right: 39.6,
    top: 5,
    pad: 0.6,
    gap: 1,
    radius: 2.4,
    label: -34.7,
    labelSize: 5,
    pilots: -29.6,
    flights: 10.5,
    names: 0.2,
    heads: 3.6,
    division: { at: [-29.6, 2.6], size: 5 },
  },
  nameSize: 5,
  headSize: 2.5,
  memory: { rim: 0.9, left: -39.4, size: 3.1, besideBox: false },
  count: {
    at: [-36, -20],
    size: 32,
    words: { at: [-35.6, -13.4], size: 4.4 },
    line: 5,
    notes: { at: [-4, -38.6], size: 2.9 },
    noteLine: 4.2,
  },
  reads: {
    number: { at: [10.9, 9], size: 14 },
    words: { at: [20.6, 9], size: 4.2 },
  },
  chips: {
    pilots: [-38, -43.4],
    flights: [15.5, -43.4],
    size: [22.5, 6.6],
    pitch: 7.4,
    text: 3.5,
    count: { at: [-37, -6.6], size: 19 },
    words: { at: [-25.4, -6.6], size: 4.2 },
  },
};

/** The upper and the lower edge of each box, if it has this count of rows. */
export function edgesOfBoxes(
  { boxes, pitch, look }: Form,
  rows: readonly number[],
): readonly (readonly [top: number, bottom: number])[] {
  let top = boxes.top;
  return Array.from({ length: BOXES }, (_, box) => {
    const start = top;
    const bottom = start + 2 * boxes.pad + (rows[box] ?? 0) * pitch - look.slit;
    top = bottom + boxes.gap;
    return [start, bottom] as const;
  });
}

/** The middle of the height of a row at a place in a list that starts at `top`. */
export const rowAt = ({ pitch, look }: Form, top: number, slot: number): number =>
  top + look.left.height / 2 + slot * pitch;

export function plateOf(
  from: Place,
  to: Place,
  radius: number,
  tone: Tone,
  strength = 1,
): PlatePart {
  return { from, to, radius, tone, light: tone === "empty" ? 0 : 1, strength };
}
