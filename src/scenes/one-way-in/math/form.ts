/** The places of the picture, in its two forms: the two tables, the documents, and the two lists. */
import { type Place, type TextAt, textAt } from "../../../math/drawing";
import type { Radii } from "../../../math/outline";
import { HALF, type PillForm } from "../../../math/parts";
import type { Column } from "../../../math/table";
import type { Tile } from "../../../math/tile";
import { lineOf, linesWith, otherSide, type Side, slotOf } from "./orders";

/** The words of a tile: an order has its number and its customer. In a line, the order is only the number, until the line gets the name. */
export type Word = "number" | "name" | "product";
type Size = readonly [width: number, height: number];

/** A list of one side: for each product the numbers of its orders, or for each order its products. */
export interface ListForm {
  readonly head: (value: number) => Tile<Word>;
  readonly entry: (n: number) => Tile<Word>;
  readonly name: TextAt;
}

export interface Form {
  /** The row of an order, or the start of a document. */
  readonly head: (side: Side, value: number) => Tile<Word>;
  /** A line in its own table. `named`: it has the name of its customer, too. */
  readonly line: (side: Side, n: number, named: boolean) => Tile<Word>;
  /** The place of a line in the document of its order (`by` is "order") or of its product. */
  readonly slot: (by: Side, n: number) => Tile<Word>;
  readonly lists: Readonly<Record<Side, ListForm>>;
  /** The list is below the tables, so its parts come from under them. Without this, they go over the free place beside the tables. */
  readonly isListBelow: boolean;
  /** The names of the two tables. */
  readonly names: { readonly heads: TextAt; readonly lines: TextAt };
  readonly answer: { readonly number: TextAt; readonly word: TextAt };
  /** For the questions of the person: the orders, and the products. */
  readonly pills: Readonly<Record<Side, PillForm>>;
}

interface ListSizes {
  readonly at: Place;
  readonly columns: number;
  readonly pitch: Size;
  readonly height: number;
  readonly text: number;
  /** The widths of a value at the start, and of the parts after it. */
  readonly head: number;
  readonly entry: number;
}
interface Sizes {
  readonly left: number;
  readonly top: number;
  /** The rows of the orders, and the documents. */
  readonly rows: { readonly pitch: number; readonly height: number; readonly text: number };
  /** The width of an order and of a product: at the start of a document, and in it. */
  readonly heads: Readonly<Record<Side, number>>;
  readonly slots: Readonly<Record<Side, number>>;
  readonly lines: {
    readonly left: number;
    readonly pitch: number;
    readonly height: number;
    readonly text: number;
    readonly number: number;
    readonly product: number;
  };
  readonly lists: Readonly<Record<Side, ListSizes>>;
  readonly isListBelow: boolean;
  readonly radius: number;
  readonly inset: number;
  readonly names: TextAt["size"];
  readonly answer: Form["answer"];
  readonly pills: Form["pills"];
}

/** Between two parts of a document, so that two equal colors are two parts. */
const SEAM = 0.45;
/** From a number to its name, for the size 1. */
const NUMBER = 0.86;

/** The words of a tile. */
const columnsOf = (side: Side, inset: number, size: number): readonly Column<Word>[] => {
  const column = (name: Word, x: number): Column<Word> => ({
    name,
    x,
    anchor: "start",
    style: "value",
    size,
    down: HALF * size,
    headUp: 0,
  });
  return side === "order"
    ? [column("number", inset), column("name", inset + NUMBER * size)]
    : [column("product", inset)];
};

function formOf(sizes: Sizes): Form {
  const { left, top, rows, heads, slots, lines, lists, radius, inset, names } = sizes;
  const radiiOf = (atLeft: boolean, atRight: boolean): Radii => {
    const [a, b] = [atLeft ? radius : 0, atRight ? radius : 0];
    return [a, b, b, a];
  };
  const rowAt = (i: number): number => top + i * rows.pitch;
  /** The name of a table is above its first row. */
  const nameAt = (x: number, y: number): TextAt => textAt(x, y - 0.6 * names, names);
  return {
    head: (side, value) => ({
      at: [left, rowAt(value)],
      size: [heads[side], rows.height],
      radii: radiiOf(true, false),
      columns: columnsOf(side, inset, rows.text),
    }),
    line: (side, n, named) => {
      const number = named ? slots.order : lines.number;
      return {
        at: [lines.left + (side === "order" ? 0 : number), top + n * lines.pitch],
        size: [side === "order" ? number : lines.product, lines.height],
        radii: radiiOf(side === "order", side === "product"),
        columns: columnsOf(side, inset, lines.text),
      };
    },
    slot: (by, n) => {
      const [side, slot] = [otherSide(by), slotOf(by, n)];
      const document = lineOf(n)[by];
      const isLast = slot === linesWith(by, document).length - 1;
      return {
        at: [left + heads[by] + SEAM + slot * (slots[side] + SEAM), rowAt(document)],
        size: [slots[side], rows.height],
        radii: radiiOf(false, isLast),
        columns: columnsOf(side, inset * 0.8, side === "order" ? 0.9 * rows.text : rows.text),
      };
    },
    lists: {
      order: { ...listOf("order", lists.order, radiiOf, inset), name: nameAt(...lists.order.at) },
      product: {
        ...listOf("product", lists.product, radiiOf, inset),
        name: nameAt(...lists.product.at),
      },
    },
    isListBelow: sizes.isListBelow,
    names: { heads: nameAt(left, top), lines: nameAt(lines.left, top) },
    answer: sizes.answer,
    pills: sizes.pills,
  };
}

/** The parts of a list. */
function listOf(
  side: Side,
  { at: [left, top], columns, pitch, height, text, head, entry }: ListSizes,
  radiiOf: (atLeft: boolean, atRight: boolean) => Radii,
  inset: number,
): Omit<ListForm, "name"> {
  const cornerOf = (i: number): Place => [
    left + (i % columns) * pitch[0],
    top + Math.floor(i / columns) * pitch[1],
  ];
  return {
    head: (i) => ({
      at: cornerOf(i),
      size: [head, height],
      radii: radiiOf(true, false),
      columns: columnsOf(side, inset, text),
    }),
    entry: (n) => {
      const i = lineOf(n)[side];
      const [x, y] = cornerOf(i);
      const slot = slotOf(side, n);
      return {
        at: [x + head + SEAM + slot * (entry + SEAM), y],
        size: [entry, height],
        radii: radiiOf(false, slot === linesWith(side, i).length - 1),
        columns: columnsOf(otherSide(side), inset * 0.8, text),
      };
    },
  };
}

export const WIDE = formOf({
  left: -81.78,
  top: -12,
  rows: { pitch: 11.2, height: 9.8, text: 5.6 },
  heads: { order: 24, product: 15 },
  slots: { order: 18.6, product: 15.5 },
  lines: { left: -44, pitch: 6.1, height: 5.6, text: 4.2, number: 7, product: 14 },
  lists: {
    product: {
      at: [14, 13],
      columns: 1,
      pitch: [0, 9],
      height: 8,
      text: 5.2,
      head: 15,
      entry: 8.4,
    },
    order: {
      at: [14, 13],
      columns: 1,
      pitch: [0, 7.2],
      height: 6.4,
      text: 4.6,
      head: 8.4,
      entry: 13.6,
    },
  },
  isListBelow: false,
  radius: 3.4,
  inset: 2.6,
  names: 5.4,
  answer: { number: textAt(13.6, 3.4, 24), word: textAt(31, 3.4, 6.2) },
  pills: {
    order: { at: [-81.78, -26.6], height: 7.6, room: 2.8, gap: 1.6, size: 4.4 },
    product: { at: [14, -26.6], height: 7.6, room: 2.8, gap: 1.6, size: 4.4 },
  },
});

export const TALL = formOf({
  left: -39.4,
  top: -26,
  rows: { pitch: 8.7, height: 7.8, text: 4.5 },
  heads: { order: 19, product: 12 },
  slots: { order: 16, product: 12.6 },
  lines: { left: -10, pitch: 4.78, height: 4.36, text: 3.5, number: 7, product: 15 },
  lists: {
    product: {
      at: [-39.4, 24],
      columns: 2,
      pitch: [40.4, 7.8],
      height: 7,
      text: 4,
      head: 11.5,
      entry: 6.2,
    },
    order: {
      at: [-39.4, 16],
      columns: 2,
      pitch: [38.2, 7.8],
      height: 7,
      text: 4,
      head: 5.8,
      entry: 11,
    },
  },
  isListBelow: true,
  radius: 2.6,
  inset: 1.9,
  names: 4.4,
  answer: { number: textAt(-38.4, 48.4, 10.4), word: textAt(-30, 48.4, 5) },
  pills: {
    order: { at: [-39.4, -46.2], height: 7.2, room: 1.9, gap: 1.2, size: 3.9 },
    product: { at: [-39.4, -37.6], height: 7.2, room: 2.6, gap: 1.2, size: 3.9 },
  },
});
