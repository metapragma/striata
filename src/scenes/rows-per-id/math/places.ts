/**
 * The places of the two forms of the picture: a wide one, and a tall one for a
 * phone. All numbers are in hundredths of the picture height.
 *
 * The rows of `speaks` stand at the left side, and the rows of `flies` at the
 * upper side. A pair is where a row and a flight meet. First, all pairs make one
 * grid. The ids are in order, so the pairs with equal ids lie in blocks. Then each
 * block takes its own part of the two sides with it, and becomes a box.
 */
import { CAPTION, LABEL_STYLES, type LabelStyle, type Place } from "../../../math/drawing";
import { mix, mixAll, smoother, within } from "../../../math/motion";
import type { Radii } from "../../../math/outline";
import type { Column } from "../../../math/table";
import type { Tile } from "../../../math/tile";
import { ARRIVED } from "./story";
import { BOXES, FLIES, SPEAKS } from "./tables";

export type RowName = "language" | "id";
export type FlightName = "id" | "code" | "day";

/** A kind of tile: its size, its corners and its words. */
type Kind<Name extends string> = Omit<Tile<Name>, "at">;

export interface Form {
  readonly tall: boolean;
  /** The two tables, side by side. */
  readonly tables: {
    readonly row: Kind<RowName>;
    readonly flight: Kind<FlightName>;
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly pitch: number;
    readonly name: { readonly size: number; readonly up: number };
    readonly headSize: number;
  };
  /** The two sides of the grid, and later of each box. */
  readonly row: Kind<RowName>;
  readonly flight: Kind<FlightName>;
  /** A pair has two halves: the word from the left side, and the word from the upper side. */
  readonly pair: readonly [language: Kind<"language">, code: Kind<"code">];
  /** From the first half to the second one. */
  readonly half: Place;
  /** The upper left corner of the grid. */
  readonly corner: Place;
  /** The space between two tiles. */
  readonly gap: number;
  /** How far the ground of a box goes over its tiles. */
  readonly rim: number;
  /** The way of each box, from its place in the grid. The last leg ends at the place of the box. */
  readonly ways: readonly (readonly Leg[])[];
  /** The numbers of a box, in its empty corner: the left end and the baseline. */
  readonly sum: { readonly at: Place; readonly size: number };
  readonly count: {
    readonly at: Place;
    readonly size: number;
    readonly word: Place;
    readonly wordSize: number;
  };
}

/** One part of the way of a box: to a new `x`, to a new `y`, or to both. The time goes from 0 to 1. */
interface Leg {
  readonly from: number;
  readonly to: number;
  readonly x?: number;
  readonly y?: number;
}

const column = <Name extends string>(
  name: Name,
  x: number,
  down: number,
  style: LabelStyle,
  size: number,
  anchor: "start" | "end" = "start",
  headUp = 2.22,
): Column<Name> => ({ name, x, anchor, style, size, down, headUp });

const round = (r: number): Radii => [r, r, r, r];

export const WIDE: Form = {
  tall: false,
  tables: {
    row: {
      size: [40.67, 9.4],
      radii: [4.7, 0, 0, 4.7],
      columns: [
        column("language", 4, 2.4, "value", LABEL_STYLES.value.size),
        column("id", 38.2, 2.4, "count", LABEL_STYLES.count.size, "end"),
      ],
    },
    flight: {
      size: [40.67, 9.4],
      radii: [0, 4.7, 4.7, 0],
      columns: [
        column("id", 2.44, 2.4, "count", LABEL_STYLES.count.size),
        column("code", 14.22, 2.4, "value", LABEL_STYLES.value.size),
        column("day", 28.22, 2.4, "data", LABEL_STYLES.data.size),
      ],
    },
    left: CAPTION[0],
    right: 41.11,
    top: -18,
    pitch: 10.4,
    name: { size: LABEL_STYLES.name.size, up: 6.67 },
    headSize: LABEL_STYLES.data.size,
  },
  row: {
    size: [26, 9.2],
    radii: [4, 0, 0, 4],
    columns: [
      column("language", 2.6, 1.8, "value", 3.95),
      column("id", 24.4, 1.8, "count", 5.6, "end"),
    ],
  },
  flight: {
    size: [17, 11],
    radii: [4, 4, 0, 0],
    columns: [
      column("id", 2.4, 0.5, "count", 5.6),
      column("code", 2.4, 4.1, "value", 3.1),
      column("day", 10.1, 4.1, "data", 2.5),
    ],
  },
  pair: [
    { size: [11, 9.2], radii: round(0.6), columns: [column("language", 1.1, 1.1, "data", 2.75)] },
    { size: [6, 9.2], radii: round(0.6), columns: [column("code", 0.75, 1.1, "data", 2.75)] },
  ],
  half: [11, 0],
  corner: [CAPTION[0], -27],
  gap: 0.6,
  rim: 1.2,
  // Two boxes go down a little, so that the box of 20 can go past them.
  ways: [
    [],
    [
      { from: 0.12, to: 0.4, x: -11.38 },
      { from: 0.36, to: 0.62, y: -27 },
    ],
    [
      { from: 0, to: 0.3, x: CAPTION[0] },
      { from: 0.24, to: 0.45, y: 23.6 },
    ],
    [
      { from: 0, to: 0.12, y: 23.6 },
      { from: 0.56, to: 0.82, y: 3 },
      { from: 0.78, to: 1, x: -11.38 },
    ],
    [{ from: 0, to: 0.12, y: 23.6 }],
  ],
  sum: { at: [2.6, 8], size: 5.4 },
  count: { at: [55, 20], size: 45.78, word: [56, 31.5], wordSize: 9 },
};

export const TALL: Form = {
  tall: true,
  tables: {
    row: {
      size: [35.5, 8.4],
      radii: [3.4, 0, 0, 3.4],
      columns: [
        column("language", 2.4, 1.5, "value", 4.4, "start", 1.7),
        column("id", 33.6, 1.5, "count", 5.4, "end", 1.7),
      ],
    },
    flight: {
      size: [35.5, 8.4],
      radii: [0, 3.4, 3.4, 0],
      columns: [
        column("id", 1.9, 1.5, "count", 5.4, "start", 1.7),
        column("code", 12, 1.5, "value", 4.4, "start", 1.7),
        column("day", 25, 1.5, "data", 2.8, "start", 1.7),
      ],
    },
    left: -38,
    right: 2.5,
    top: -28,
    pitch: 9.2,
    name: { size: 5.6, up: 5.8 },
    headSize: 2.4,
  },
  row: {
    size: [17.4, 8.4],
    radii: [2.6, 0, 0, 2.6],
    columns: [
      column("language", 0.9, 1.1, "value", 2.95),
      column("id", 16.7, 1.1, "count", 3.8, "end"),
    ],
  },
  flight: {
    size: [9.3, 11],
    radii: [2.6, 2.6, 0, 0],
    columns: [
      column("id", 1.2, -0.8, "count", 4.4),
      column("code", 1.2, 2, "data", 2.4),
      column("day", 1.2, 4.5, "data", 2.4),
    ],
  },
  pair: [
    {
      size: [9.3, 4.2],
      radii: round(0.4),
      columns: [column("language", 0.55, 0.85, "data", 2.35)],
    },
    { size: [9.3, 4.2], radii: round(0.4), columns: [column("code", 0.55, 0.85, "data", 2.35)] },
  ],
  half: [0, 4.2],
  corner: [-38.6, -47],
  gap: 0.6,
  rim: 0.9,
  ways: [
    [],
    [
      { from: 0.12, to: 0.4, x: 1 },
      { from: 0.36, to: 0.62, y: -47 },
    ],
    [
      { from: 0, to: 0.3, x: -38.6 },
      { from: 0.24, to: 0.45, y: -2.4 },
    ],
    [
      { from: 0, to: 0.12, y: 0.4 },
      { from: 0.58, to: 1, x: 1 },
    ],
    [{ from: 0, to: 0.3, y: 21.6 }],
  ],
  sum: { at: [0.6, 7.2], size: 3.9 },
  count: { at: [-38.2, 40], size: 24, word: [-37.6, 47.5], wordSize: 5.6 },
};

/** The places of all tiles at a moment. */
export interface Layout {
  readonly rows: readonly Tile<RowName>[];
  readonly columns: readonly Tile<FlightName>[];
  readonly pairs: readonly (readonly (readonly [Tile<"language">, Tile<"code">])[])[];
  /** The upper left corner of each box. */
  readonly boxes: readonly Place[];
}

const tile = <Name extends string>(kind: Kind<Name>, at: Place): Tile<Name> => ({ ...kind, at });

/** The two tables, side by side. */
function sideBySide({ tables }: Form) {
  const down = (i: number): number => tables.top + i * tables.pitch;
  return {
    rows: SPEAKS.map((_, i) => tile(tables.row, [tables.left, down(i)])),
    columns: FLIES.map((_, j) => tile(tables.flight, [tables.right, down(j)])),
  };
}

/** The place of a pair in a box or in the grid: `corner` is the upper left corner, and `i` and `j` count from there. */
function inside(form: Form, [x, y]: Place) {
  const { row, flight, gap } = form;
  const [left, top] = [x + row.size[0] + gap, y + flight.size[1] + gap];
  const [wide, high] = [flight.size[0] + gap, row.size[1] + gap];
  return {
    row: (i: number): Place => [x, top + i * high],
    column: (j: number): Place => [left + j * wide, y],
    pair: (i: number, j: number): Place => [left + j * wide, top + i * high],
  };
}

/** `place` goes from 0 (two tables) to 1 (one grid) and to 2 (one box for each id). */
export function layoutOf(form: Form, place: number): Layout {
  const grid = inside(form, form.corner);
  const [wide, high] = [form.flight.size[0] + form.gap, form.row.size[1] + form.gap];

  /** The upper left corner of each box, if its pairs are where they are in the grid. */
  const starts = BOXES.map((_, b): Place => {
    const before = BOXES.slice(0, b);
    const [i, j] = [
      before.reduce((sum, { rows }) => sum + rows.length, 0),
      before.reduce((sum, { columns }) => sum + columns.length, 0),
    ];
    return [form.corner[0] + j * wide, form.corner[1] + i * high];
  });
  // First, each part of the two sides goes to its block. Then the boxes go to their places.
  const own = smoother(within(place, 1.05, 1.36));
  const packed = within(place, 1.4, ARRIVED);
  const corners = starts.map((start, b) =>
    (form.ways[b] ?? []).reduce(([x, y], leg): Place => {
      const k = smoother(within(packed, leg.from, leg.to));
      return [mix(x, leg.x ?? x, k), mix(y, leg.y ?? y, k)];
    }, start),
  );

  const boxAt = (b: number) => inside(form, corners[b] ?? form.corner);
  const boxOfRow = SPEAKS.map((_, i) => BOXES.findIndex(({ rows }) => rows.includes(i)));
  const boxOfColumn = FLIES.map((_, j) => BOXES.findIndex(({ columns }) => columns.includes(j)));

  const tables = sideBySide(form);
  const narrow = smoother(within(place, 0, 0.35));
  const apart = smoother(within(place, 0, 0.2));
  const across = smoother(within(place, 0.15, 0.65));
  const up = smoother(within(place, 0.55, 1));

  const rows = SPEAKS.map((_, i): Tile<RowName> => {
    const b = boxOfRow[i] ?? 0;
    const [x, y] = boxAt(b).row(BOXES[b]?.rows.indexOf(i) ?? 0);
    const end = tile(form.row, own < 1 ? mixAll(grid.row(i), [x, y] as Place, own) : [x, y]);
    return mixAll(tables.rows[i] ?? end, end, narrow);
  });
  const columns = FLIES.map((_, j): Tile<FlightName> => {
    const b = boxOfColumn[j] ?? 0;
    const at = boxAt(b).column(BOXES[b]?.columns.indexOf(j) ?? 0);
    const end = tile(form.flight, own < 1 ? mixAll(grid.column(j), at, own) : at);
    const start = tables.columns[j] ?? end;
    const height = mix(start.size[1], end.size[1], up);
    // The words get their own lines first, so that they do not meet when the flight gets narrow.
    const lines = end.columns.map((word) => ({
      ...word,
      down: (word.down * height) / end.size[1],
    }));
    const words = mixAll(start.columns, lines, apart).map((word, n) => ({
      ...word,
      x: mix(start.columns[n]?.x ?? word.x, lines[n]?.x ?? word.x, across),
    }));
    // A flight goes to the side at its own height, and then up. So it never crosses another flight.
    const now = mixAll(start, end, across);
    return {
      ...now,
      columns: words,
      size: [now.size[0], height],
      at: [now.at[0], mix(start.at[1], end.at[1], up)],
    };
  });
  const pairs = SPEAKS.map((_, i) =>
    FLIES.map((_, j) => {
      const b = boxOfRow[i] ?? 0;
      const equal = b === boxOfColumn[j];
      const at = equal
        ? boxAt(b).pair(BOXES[b]?.rows.indexOf(i) ?? 0, BOXES[b]?.columns.indexOf(j) ?? 0)
        : grid.pair(i, j);
      const [language, code] = form.pair;
      return [
        tile(language, at),
        tile(code, [at[0] + form.half[0], at[1] + form.half[1]]),
      ] as const;
    }),
  );
  return { rows, columns, pairs, boxes: corners };
}
