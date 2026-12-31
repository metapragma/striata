/** The places of the picture, in its two forms: the table, the box of the pilot, and the two lists. */
import { type TextAt, textAt } from "../../../math/drawing";
import type { Radii } from "../../../math/outline";
import { HALF } from "../../../math/parts";
import type { Tile } from "../../../math/tile";

/** What a tile shows: the pilot, a language or a plane. */
export type Part = "pilot" | "language" | "plane";
export type Half = Exclude<Part, "pilot">;
/** A part of a row, or a name at the edge of the box, with its one word. */
export type Cell = Tile<Part>;

export interface Form {
  /** A row of the table: pilot, language, plane. `row` counts from the top. */
  readonly table: (part: Part, row: number) => Cell;
  /** The upper left corner of the box has the pilot. */
  readonly corner: Cell;
  /** A name at the left edge or at the upper edge of the box. */
  readonly edge: (part: Half, index: number) => Cell;
  /** The half of a pair in the box. */
  readonly half: (part: Half, language: number, plane: number) => Cell;
  /** A row of one of the two lists. Each row has the pilot, too. */
  readonly list: (list: Half, part: "pilot" | "value", row: number) => Cell;
  readonly names: { readonly language: TextAt; readonly plane: TextAt };
  /** The size of the names of the columns. */
  readonly heads: number;
  readonly answer: { readonly number: TextAt; readonly word: TextAt };
}

interface Sizes {
  readonly left: number;
  /** The table: the top of its first row, the distance of its rows, and the widths of its parts. */
  readonly table: {
    readonly top: number;
    readonly pitch: number;
    readonly height: number;
    readonly widths: readonly [pilot: number, language: number, plane: number];
    readonly text: number;
  };
  readonly box: {
    readonly top: number;
    readonly edge: readonly [width: number, height: number];
    readonly place: readonly [width: number, height: number];
    readonly gap: number;
    /** The width of the language in a pair. */
    readonly language: number;
    readonly text: number;
    readonly names: number;
  };
  readonly lists: {
    readonly planes: number;
    readonly widths: readonly [pilot: number, language: number, plane: number];
  };
  readonly radius: number;
  readonly inset: number;
  readonly names: number;
  readonly heads: { readonly up: number; readonly size: number };
  readonly answer: Form["answer"];
}

const ROUND = { left: [1, 0, 0, 1], right: [0, 1, 1, 0], up: [1, 1, 0, 0], none: [0, 0, 0, 0] };
const radiiOf = (side: keyof typeof ROUND, radius: number): Radii => {
  const [a = 0, b = 0, c = 0, d = 0] = ROUND[side];
  return [a * radius, b * radius, c * radius, d * radius];
};

function formOf(sizes: Sizes): Form {
  const { left, table, box, lists, radius, inset } = sizes;
  const [pilot, language, plane] = table.widths;
  const startOf = { pilot: left, language: left + pilot, plane: left + pilot + language };
  const widthOf = { pilot, language, plane };
  const [edgeWide, edgeHigh] = box.edge;
  const [wide, high] = box.place;
  const columnAt = (i: number): number => left + edgeWide + box.gap + i * (wide + box.gap);
  const lineAt = (i: number): number => box.top + edgeHigh + box.gap + i * (high + box.gap);
  const listLeft = { language: left, plane: lists.planes };
  /** The one word of a tile. */
  const wordAt = (name: Part, size: number, x = inset): Pick<Cell, "columns"> => ({
    columns: [
      { name, x, anchor: "start", style: "value", size, down: HALF * size, headUp: sizes.heads.up },
    ],
  });
  return {
    table: (part, row) => ({
      at: [startOf[part], table.top + row * table.pitch],
      size: [widthOf[part], table.height],
      radii: radiiOf(part === "pilot" ? "left" : part === "plane" ? "right" : "none", radius),
      ...wordAt(part, table.text),
    }),
    corner: {
      at: [left, box.top],
      size: [edgeWide, edgeHigh],
      radii: radiiOf("left", radius),
      ...wordAt("pilot", box.names),
    },
    edge: (part, index) => ({
      at: part === "language" ? [left, lineAt(index)] : [columnAt(index), box.top],
      size: part === "language" ? [edgeWide, high] : [wide, edgeHigh],
      radii: radiiOf(part === "language" ? "left" : "up", radius),
      ...wordAt(part, box.names),
    }),
    half: (part, line, column) => ({
      at: [columnAt(column) + (part === "language" ? 0 : box.language), lineAt(line)],
      size: [part === "language" ? box.language : wide - box.language, high],
      radii: radiiOf(part === "language" ? "left" : "right", 1),
      ...wordAt(part, box.text, inset / 2),
    }),
    list: (list, part, row) => {
      const [first, second, third] = lists.widths;
      return {
        at: [listLeft[list] + (part === "pilot" ? 0 : first), table.top + row * table.pitch],
        size: [part === "pilot" ? first : list === "language" ? second : third, table.height],
        radii: radiiOf(part === "pilot" ? "left" : "right", radius),
        ...wordAt(part === "pilot" ? "pilot" : list, table.text),
      };
    },
    names: {
      language: textAt(left, table.top - sizes.names, sizes.heads.size * 2.2),
      plane: textAt(lists.planes, table.top - sizes.names, sizes.heads.size * 2.2),
    },
    heads: sizes.heads.size,
    answer: sizes.answer,
  };
}

export const WIDE = formOf({
  left: -81.78,
  table: { top: -13, pitch: 13, height: 12.2, widths: [22, 35, 31], text: 6.4 },
  box: {
    top: -25,
    edge: [29, 12.2],
    place: [33, 14.4],
    gap: 0.8,
    language: 18.2,
    text: 4.6,
    names: 5.8,
  },
  lists: { planes: -14, widths: [20, 33, 31] },
  radius: 4,
  inset: 3.2,
  names: 7,
  heads: { up: 2.2, size: 3.11 },
  answer: { number: textAt(53, 10, 28), word: textAt(54, 20, 6.89) },
});

export const TALL = formOf({
  left: -38.6,
  table: { top: -26, pitch: 11, height: 10.2, widths: [15, 24, 20], text: 5 },
  box: {
    top: -36,
    edge: [14.6, 9],
    place: [20.4, 11],
    gap: 0.45,
    language: 11.4,
    text: 2.95,
    names: 3.7,
  },
  lists: { planes: 4, widths: [13, 22, 20] },
  radius: 3.2,
  inset: 1.8,
  names: 6.4,
  heads: { up: 1.8, size: 2.5 },
  answer: { number: textAt(-38, 32, 26), word: textAt(-38, 42, 6) },
});
