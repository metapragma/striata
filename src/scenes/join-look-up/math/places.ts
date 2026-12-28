/**
 * The places of the two forms of the picture: a wide one, and a tall one for a
 * phone. All numbers are in hundredths of the picture height. In the tall form,
 * a row has two lines, and the large numbers are below the tables.
 */
import { CAPTION, LABEL_STYLES, type LabelStyle, type Place } from "../../../math/drawing";
import { mixAll } from "../../../math/motion";
import type { Column, Row } from "../../../math/table";
import type { Flight, Pilot } from "./tables";

/** From the upper edge of the first row to the upper edge of the next one. */
interface Table {
  readonly top: number;
  readonly pitch: number;
}

/** What moves when the long rows close to one table. */
interface Tables {
  readonly pilotRow: Row<keyof Pilot>;
  readonly pilots: Table;
  readonly flights: Table;
  /** The size and the baseline of the name of the pilot table. */
  readonly pilotName: { readonly size: number; readonly y: number };
}

export interface Form {
  readonly tall: boolean;
  /** The left end of the pilot table. */
  readonly left: number;
  /** The left end of the table of flights. A copy of a pilot ends here. */
  readonly seam: number;
  readonly flightRow: Row<keyof Flight>;
  readonly open: Tables;
  readonly closed: Tables;
  readonly flightsName: { readonly size: number; readonly y: number };
  /** The size of the names of the columns. */
  readonly headSize: number;
  readonly note: { readonly at: Place; readonly size: number };
  /** The large card with the two numbers. Its halves meet at `middle`. */
  readonly card: {
    readonly left: number;
    readonly middle: number;
    readonly right: number;
    readonly y: number;
    readonly height: number;
    readonly size: number;
    readonly wordSize: number;
  };
  /** The number of rows, and the word next to it. `gap` is the space between them. */
  readonly answer: {
    readonly at: Place;
    readonly size: number;
    readonly wordSize: number;
    readonly gap: number;
  };
  /** The formula. Its middle is above the seam. */
  readonly formula: {
    readonly size: number;
    readonly y: number;
    /** From the middle to the two names: with the word between them, and with the sign. */
    readonly wordGap: number;
    readonly signGap: number;
    readonly sign: readonly [halfWidth: number, height: number];
    readonly wordY: number;
    readonly wordSize: number;
    readonly conditionY: number;
    readonly conditionSize: number;
    readonly conditionGap: number;
    /** How far the first name comes from the side of its table. */
    readonly way: number;
  };
  /** The width of a line, and the radius of the dots at its ends. */
  readonly line: readonly [bright: number, quiet: number];
  readonly dot: readonly [bright: number, quiet: number];
}

/** The sizes and the baselines of the words in a row. */
type Look = Pick<Column<string>, "style" | "size" | "down" | "headUp">;

const look = (
  style: LabelStyle,
  down: number,
  headUp: number,
  size: number = LABEL_STYLES[style].size,
): Look => ({ style, size, down, headUp });

/** A column with the left end of its letters at `x`, and one with the right end there. */
const from = <Name extends string>(x: number, name: Name, own: Look): Column<Name> => ({
  name,
  x,
  anchor: "start",
  ...own,
});
const upTo = <Name extends string>(x: number, name: Name, own: Look): Column<Name> => ({
  ...from(x, name, own),
  anchor: "end",
});

const pilotRow = (
  [width, height, radius]: readonly [number, number, number],
  [name, base, hours, id]: readonly [number, number, number, number],
  { word, data, count }: { readonly word: Look; readonly data: Look; readonly count: Look },
): Row<keyof Pilot> => ({
  width,
  height,
  radius,
  columns: [
    from(name, "name", word),
    from(base, "base", data),
    upTo(hours, "hours", data),
    upTo(id, "id", count),
  ],
});

const WIDE_LOOK = {
  word: look("value", 2.4, 2.22),
  data: look("data", 2.4, 2.22),
  count: look("count", 2.4, 2.22),
};

export const WIDE: Form = {
  tall: false,
  left: CAPTION[0],
  seam: 41.11,
  flightRow: {
    width: 40.67,
    height: 9.78,
    radius: 4.89,
    columns: [
      from(2.44, "id", WIDE_LOOK.count),
      from(14.22, "code", WIDE_LOOK.word),
      from(28.22, "day", WIDE_LOOK.data),
    ],
  },
  open: {
    pilotRow: pilotRow([50, 9.78, 4.89], [4, 19.11, 35.78, 47.56], WIDE_LOOK),
    pilots: { top: -12.78, pitch: 10.44 },
    flights: { top: -18, pitch: 10.44 },
    pilotName: { size: LABEL_STYLES.name.size, y: -19.44 },
  },
  closed: {
    pilotRow: pilotRow([36, 5.56, 2.78], [2.67, 13.33, 25.33, 34.22], {
      word: look("value", 1.52, 2.22, 3.44),
      data: look("data", 1.52, 2.22, 2.44),
      count: look("count", 1.52, 2.22, 4.67),
    }),
    pilots: { top: -24.67, pitch: 6.11 },
    flights: { top: -15.94, pitch: 10.08 },
    pilotName: { size: 4.89, y: -26.67 },
  },
  flightsName: { size: LABEL_STYLES.name.size, y: -24.67 },
  headSize: LABEL_STYLES.data.size,
  note: { at: [CAPTION[0], 44], size: LABEL_STYLES.note.size },
  card: {
    left: -28.22,
    middle: 4.67,
    right: 37.56,
    y: 13,
    height: 33.78,
    size: LABEL_STYLES.big.size,
    wordSize: 4.67,
  },
  answer: {
    at: [CAPTION[0], 43.78],
    size: LABEL_STYLES.giant.size,
    wordSize: LABEL_STYLES.title.size,
    gap: 3.2,
  },
  formula: {
    size: 9.33,
    y: -31.78,
    wordGap: 11.11,
    signGap: 8.44,
    sign: [4.67, 5.11],
    wordY: -39.11,
    wordSize: 4,
    conditionY: -24.89,
    conditionSize: 3.33,
    conditionGap: 2.22,
    way: 7.78,
  },
  line: [0.44, 0.28],
  dot: [0.78, 0.56],
};

/** Two lines in a row, and two lines of names above the first row. */
const TALL_LOOK = {
  word: look("value", 0.45, 4.73, 3.73),
  data: look("data", 3.27, 1.64, 2.36),
  count: look("count", 0.45, 4.73, 5.09),
};

const TALL_TABLES: Tables = {
  pilotRow: pilotRow([21.27, 8.55, 3.27], [2, 2, 15.45, 19.8], TALL_LOOK),
  pilots: { top: -24, pitch: 9.09 },
  flights: { top: -28.55, pitch: 9.09 },
  pilotName: { size: 5.64, y: -32.36 },
};

export const TALL: Form = {
  tall: true,
  left: -38,
  seam: 17.45,
  flightRow: {
    width: 20.55,
    height: 8.55,
    radius: 3.27,
    columns: [
      from(1.45, "id", TALL_LOOK.count),
      from(10.18, "code", TALL_LOOK.word),
      from(10.18, "day", TALL_LOOK.data),
    ],
  },
  open: TALL_TABLES,
  closed: { ...TALL_TABLES, flights: { top: -28.55, pitch: 8.82 } },
  flightsName: { size: 5.64, y: -36.91 },
  headSize: 2.36,
  note: { at: [-36.91, 31], size: 3.45 },
  card: {
    left: -25,
    middle: 0,
    right: 25,
    y: 37.9,
    height: 21.45,
    size: 14.55,
    wordSize: 3.64,
  },
  answer: { at: [-36.91, 47.6], size: 27.27, wordSize: 9.09, gap: 1.91 },
  formula: {
    size: 6.18,
    y: -41.09,
    wordGap: 7.27,
    signGap: 5.64,
    sign: [2.91, 3.27],
    wordY: -46.18,
    wordSize: 2.91,
    conditionY: -37,
    conditionSize: 2.55,
    conditionGap: 1.82,
    way: 7.78,
  },
  line: [0.36, 0.25],
  dot: [0.64, 0.45],
};

/** The places at a moment. A place of a row is its left end, in the middle of its height. */
export interface Layout {
  readonly pilotRow: Row<keyof Pilot>;
  readonly pilot: (i: number) => Place;
  readonly flight: (j: number) => Place;
  readonly copy: (j: number) => Place;
  /** The right end of the pilot table. */
  readonly edge: number;
  readonly pilotTop: number;
  readonly flightTop: number;
  readonly pilotName: Tables["pilotName"];
}

/** `close` goes from 0 (six rows) to 1 (one table). */
export function layoutOf({ left, seam, open, closed, flightRow }: Form, close: number): Layout {
  const { pilotRow, pilots, flights, pilotName } = mixAll(open, closed, close);
  const middle = (table: Table, height: number, i: number): number =>
    table.top + height / 2 + i * table.pitch;
  const flightY = (j: number): number => middle(flights, flightRow.height, j);
  return {
    pilotRow,
    pilot: (i) => [left, middle(pilots, pilotRow.height, i)],
    flight: (j) => [seam, flightY(j)],
    // A copy is as large as an open row of the pilot table.
    copy: (j) => [seam - open.pilotRow.width, flightY(j)],
    edge: left + pilotRow.width,
    pilotTop: pilots.top,
    flightTop: flights.top,
    pilotName,
  };
}
