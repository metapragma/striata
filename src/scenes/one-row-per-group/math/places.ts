/**
 * The places of the two forms of the picture: a wide one, and a tall one for a
 * phone. All numbers are in hundredths of the picture height.
 *
 * Each row of the table is a line of cells. At the right of the table is room for
 * the functions: one cell of a function beside each group.
 */
import { CAPTION, LABEL_STYLES, type LabelStyle, type Place } from "../../../math/drawing";
import { mix, mixAll, smoother, within } from "../../../math/motion";
import type { Radii } from "../../../math/outline";
import type { Column } from "../../../math/table";
import { type Melting, meltDown, type Tile } from "../../../math/tile";
import type { FunctionName, Story } from "./story";
import { COLUMNS, type ColumnName, FLIES } from "./tables";

/** How a word stands in a cell: the space at its left side, and its size. */
interface Word {
  readonly x: number;
  readonly style: LabelStyle;
  readonly size: number;
}

/** A column of cells. `small` is the word if the rows of a group share the height of one row. */
interface Cell extends Word {
  readonly width: number;
  readonly small: number;
}

export interface Form {
  /** The upper left corner of the first row. */
  readonly corner: Place;
  readonly height: number;
  /** The height of a row when each group is one row. Then the rows of a group share this height. */
  readonly high: number;
  /** The space between two cells, between two groups, and between two rows of the result. */
  readonly gap: number;
  readonly apart: number;
  readonly close: number;
  readonly radius: number;
  readonly cells: Readonly<Record<ColumnName, Cell>>;
  /** The space between the table and the functions, and how wide the functions are in the result. */
  readonly aside: number;
  readonly made: Readonly<Record<FunctionName, Cell & { readonly wide: number }>>;
  /** The names above the columns: their size, how far they are above the first row, and their height as places for a click. */
  readonly head: { readonly size: number; readonly up: number; readonly high: number };
  readonly name: { readonly size: number; readonly up: number };
  readonly count: {
    readonly at: Place;
    readonly size: number;
    readonly word: number;
    readonly wordSize: number;
  };
}

export const FUNCTIONS = ["sum", "count"] as const satisfies readonly FunctionName[];

const cell = (
  width: number,
  x: number,
  style: LabelStyle,
  size: number = LABEL_STYLES[style].size,
  small: number = size,
): Cell => ({ width, x, style, size, small });

export const WIDE: Form = {
  corner: [CAPTION[0], -17],
  height: 9.2,
  high: 14,
  gap: 0.6,
  apart: 2.6,
  close: 0.8,
  radius: 4.4,
  cells: {
    id: cell(17, 4, "count", 7),
    code: cell(23, 3.2, "value", 5.11, 4.7),
    day: cell(18, 3, "data", 3.2, 3.2),
    hours: cell(17, 5, "value", 5.11, 4.7),
  },
  aside: 3,
  made: {
    sum: { ...cell(27, 4, "count", 6.4), wide: 33 },
    count: { ...cell(17, 5, "count", 6.4), wide: 23 },
  },
  head: { size: LABEL_STYLES.data.size, up: 2.4, high: 6.4 },
  name: { size: LABEL_STYLES.name.size, up: 7 },
  count: { at: [54, 22], size: LABEL_STYLES.giant.size, word: 33.5, wordSize: 9 },
};

export const TALL: Form = {
  corner: [-38.6, -36],
  height: 7.8,
  high: 12,
  gap: 0.5,
  apart: 2,
  close: 0.6,
  radius: 2.6,
  cells: {
    id: cell(9, 1.9, "count", 4.4),
    code: cell(11.4, 1.5, "value", 3.7, 3.5),
    day: cell(8.6, 1.4, "data", 2.5, 2.5),
    hours: cell(7.4, 2.4, "value", 3.7, 3.5),
  },
  aside: 1.4,
  made: {
    sum: { ...cell(23, 2, "count", 4.2), wide: 24 },
    count: { ...cell(13, 2.6, "count", 4.2), wide: 17 },
  },
  head: { size: 2.4, up: 1.7, high: 5 },
  name: { size: 5.4, up: 5.6 },
  count: { at: [-37, 40], size: 24, word: 47.5, wordSize: 5.6 },
};

/** The upper and the lower edge of a row, or of a group. */
type Span = readonly [top: number, bottom: number];
const mixSpans = (a: Span, b: Span, k: number): Span => [mix(a[0], b[0], k), mix(a[1], b[1], k)];

/** The places of all parts at a moment. */
export interface Layout {
  /** For each row, its cells. */
  readonly rows: readonly Readonly<Record<ColumnName, Tile<ColumnName>>>[];
  /** For each group, its cells of the key: they melt into one. */
  readonly keys: readonly (readonly Melting<ColumnName>[])[];
  readonly made: readonly Readonly<Record<FunctionName, Tile<FunctionName>>>[];
  /** The left end of each column and of each function. */
  readonly lefts: Readonly<Record<ColumnName | FunctionName, number>>;
}

/** Where the rows and the groups are, from the top to the bottom. */
function spansOf(form: Form, { groups, low, result }: Story) {
  const { corner, height, high: line, gap } = form;
  const apart = mix(form.apart, form.close, smoother(result));
  const few = smoother(low);
  let [open, flat] = [corner[1], corner[1]];
  const rows: Span[] = [];
  const all = groups.map((group): Span => {
    const count = group.rows.length;
    const [start, first] = [open, flat];
    const share = (line - (count - 1) * gap) / count;
    group.rows.forEach((row, n) => {
      const tall: Span = [start + n * (height + gap), start + n * (height + gap) + height];
      const thin: Span = [first + n * (share + gap), first + n * (share + gap) + share];
      rows[row] = mixSpans(tall, thin, few);
    });
    const end = start + count * (height + gap) - gap;
    open = end + apart;
    flat = first + line + apart;
    return mixSpans([start, end], [first, first + line], few);
  });
  return { rows, all };
}

export function layoutOf(form: Form, story: Story): Layout {
  const { corner, height, gap, cells, made } = form;
  const { by, groups, together, low } = story;
  const spans = spansOf(form, story);

  const starts = COLUMNS.map(
    (_, c) =>
      corner[0] + COLUMNS.slice(0, c).reduce((sum, name) => sum + cells[name].width + gap, 0),
  );
  const [first = 0, second = 0, third = 0, fourth = 0] = starts;
  const table = fourth + cells.hours.width;
  const closed = smoother(within(story.result, 0.4, 1));
  const [narrow, wide] = [table + form.aside, first + cells.id.width + gap];
  const widthOf = (name: FunctionName) => mix(made[name].width, made[name].wide, closed);
  const sum = mix(narrow, wide, closed);
  const lefts = {
    id: first,
    code: second,
    day: third,
    hours: fourth,
    sum,
    count: sum + widthOf("sum") + gap,
  };

  const [out, along, back] = [
    smoother(within(together, 0, 0.32)),
    smoother(within(together, 0.3, 0.7)),
    smoother(within(together, 0.68, 1)),
  ];
  /** The first row of a group stays in its line. The other rows step out, go to their group, and step in. */
  const lane = (table - corner[0] + gap) * (out - back);
  const follows = FLIES.map((_, i) => groups.some(({ rows }) => rows.indexOf(i) > 0));

  const few = smoother(low);
  const rows = FLIES.map((_, i) => {
    const start: Span = [corner[1] + i * (height + gap), corner[1] + i * (height + gap) + height];
    const [top, bottom] = mixSpans(start, spans.rows[i] ?? start, along);
    const shift = follows[i] ? lane : 0;
    const shared = groups.some((group) => group.rows.length > 1 && group.rows.includes(i));
    const tiles = COLUMNS.map((name): [ColumnName, Tile<ColumnName>] => [
      name,
      tileOf(
        name,
        cells[name],
        [lefts[name] + shift, top],
        [cells[name].width, bottom - top],
        radiiOf(form, name),
        name === by || !shared ? 0 : few,
      ),
    ]);
    return Object.fromEntries(tiles) as Record<ColumnName, Tile<ColumnName>>;
  });
  return {
    rows,
    keys: groups.map((group) =>
      meltDown(
        group.rows.flatMap((i) => rows[i]?.[by] ?? []),
        story.melt,
      ),
    ),
    made: spans.all.map(([top, bottom]) => {
      const tiles = FUNCTIONS.map((name): [FunctionName, Tile<FunctionName>] => [
        name,
        tileOf(
          name,
          made[name],
          [lefts[name], top],
          [widthOf(name), bottom - top],
          name === "count" ? [gap, form.radius, form.radius, gap] : [gap, gap, gap, gap],
          0,
        ),
      ]);
      return Object.fromEntries(tiles) as Record<FunctionName, Tile<FunctionName>>;
    }),
    lefts,
  };
}

/** Only the two ends of a row are round. */
const radiiOf = ({ radius, gap }: Form, name: ColumnName): Radii =>
  name === "id"
    ? [radius, gap, gap, radius]
    : name === "hours"
      ? [gap, radius, radius, gap]
      : [gap, gap, gap, gap];

/** How far the baseline of a word is below the middle of its cell, for the size 1. */
const DOWN = { count: 0.32, value: 0.33, data: 0.35 } as const;

function columnOf<Name extends string>(name: Name, { x, style, size }: Word): Column<Name> {
  const down = size * (style === "count" || style === "value" ? DOWN[style] : DOWN.data);
  return { name, x, anchor: "start", style, size, down, headUp: 0 };
}

const tileOf = <Name extends string>(
  name: Name,
  kind: Cell,
  at: Place,
  size: readonly [number, number],
  radii: Radii,
  small: number,
): Tile<Name> => ({
  at,
  size,
  radii,
  columns: [mixAll(columnOf(name, kind), columnOf(name, { ...kind, size: kind.small }), small)],
});
