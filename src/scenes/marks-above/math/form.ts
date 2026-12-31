/**
 * The places of the picture. Each box has a head with its name and a place for each person. In the wide
 * form, the two tables stand side by side. On a phone, one is below the other.
 */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import { type Box, isRow, isTable, ROWS, rowsOf, TABLES, type Table, wayTo } from "./locks";

export type Person = "Ada" | "Ben";
export const PEOPLE: readonly Person[] = ["Ada", "Ben"];

export interface Sides {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}
export const middleOf = ({ left, top, width, height }: Sides): Place => [
  left + width / 2,
  top + height / 2,
];

interface TableForm {
  /** The box of the table. */
  readonly left: number;
  readonly right: number;
  readonly top: number;
  /** From the upper left corner of the table: the left ends of the places of Ada and of Ben. */
  readonly people: Readonly<Record<Person, number>>;
  /** Where the text beside the name of a row ends. */
  readonly says: number;
}

export interface Form extends NoteForm {
  readonly shop: Sides;
  readonly tables: Readonly<Record<Table, TableForm>>;
  /** The height of a head, the space above and below it, and the space at the left and right side of a table. */
  readonly head: { readonly height: number; readonly room: number; readonly side: number };
  /** The way from row to row, and the height of a row. */
  readonly row: { readonly step: number; readonly height: number };
  /** The width of the place of a person. */
  readonly place: number;
  readonly radius: number;
  readonly names: {
    /** From the left end of a box to its name. */
    readonly in: number;
    readonly box: number;
    readonly row: number;
    readonly says: number;
  };
  /** The words on a lock, and the two lines on a mark, each with its size. */
  readonly lock: number;
  readonly mark: {
    readonly name: number;
    readonly work: number;
    readonly up: number;
    readonly down: number;
  };
  readonly look: number;
  readonly line: { readonly box: number; readonly mark: number; readonly frame: number };
  readonly sum: { readonly at: Place; readonly size: number };
  /** The answers to the question, and the buttons at the end. A name stands before its two buttons. */
  readonly pills: PillForm;
  readonly own: PillForm & { readonly name: number };
}

const { note } = LABEL_STYLES;
const LEFT = CAPTION[0];

export const WIDE: Form = {
  shop: { left: LEFT, top: -30, width: -2 * LEFT, height: 70.6 },
  tables: {
    prices: {
      left: LEFT + 1.6,
      right: 1.4,
      top: -17.6,
      people: { Ada: 27.6, Ben: 54.2 },
      says: 25.8,
    },
    orders: {
      left: 3,
      right: -LEFT - 1.6,
      top: -17.6,
      people: { Ada: 23.2, Ben: 49.8 },
      says: 21.8,
    },
  },
  head: { height: 9.4, room: 1.4, side: 1.4 },
  row: { step: 7.3, height: 6.5 },
  place: 25.4,
  radius: 1.1,
  names: { in: 2.6, box: 5.6, row: 4.6, says: 3.6 },
  lock: 3.45,
  mark: { name: 3.9, work: 3, up: 0.5, down: 3.1 },
  look: 3.3,
  line: { box: 0.22, mark: 0.42, frame: 0.6 },
  sum: { at: [LEFT, 46.6], size: 6 },
  pills: { at: [LEFT, 45.4], height: 7, room: 4, gap: 3, size: 4.8 },
  own: { at: [LEFT, 45.4], height: 6.4, room: 3, gap: 1.6, size: 4.2, name: 4.8 },
  half: -LEFT,
  note: { y: 46.4, size: note.size, line: null },
};

const TALL_HALF = 39;
export const TALL: Form = {
  shop: { left: -TALL_HALF, top: -48.6, width: 2 * TALL_HALF, height: 88 },
  tables: {
    prices: {
      left: -TALL_HALF + 1,
      right: TALL_HALF - 1,
      top: -37.8,
      people: { Ada: 23.4, Ben: 49.6 },
      says: 22,
    },
    orders: {
      left: -TALL_HALF + 1,
      right: TALL_HALF - 1,
      top: 9.6,
      people: { Ada: 23.4, Ben: 49.6 },
      says: 22,
    },
  },
  head: { height: 8.6, room: 1.1, side: 1 },
  row: { step: 5.75, height: 5.15 },
  place: 25.2,
  radius: 1,
  names: { in: 1.8, box: 4.8, row: 4, says: 3.2 },
  lock: 3.4,
  mark: { name: 3.6, work: 2.8, up: 0.5, down: 2.85 },
  look: 3,
  line: { box: 0.2, mark: 0.36, frame: 0.5 },
  sum: { at: [-38, 45], size: 5 },
  pills: { at: [-38, 45], height: 6.6, room: 3, gap: 2, size: 4.4 },
  own: { at: [-38, 45], height: 6, room: 1.7, gap: 0.8, size: 3.4, name: 3.9 },
  half: 38,
  note: { y: 43.6, size: 3.3, line: 4.4 },
};

const heightOf = ({ head, row }: Form, table: Table): number =>
  head.room + head.height + head.room + ROWS[table].length * row.step + head.room / 2;

/** The table in which a box is. The shop has its places above the prices. */
export const tableOf = (box: Box): Table => wayTo(box).find(isTable) ?? "prices";

/** The sides of a box: the shop, a table, or a row. */
export function sidesOf(form: Form, box: Box): Sides {
  if (box === "shop") {
    return form.shop;
  }
  const table = tableOf(box);
  const { left, right, top } = form.tables[table];
  if (!isRow(box)) {
    return { left, top, width: right - left, height: heightOf(form, table) };
  }
  const { head, row } = form;
  return {
    left: left + head.side,
    top: top + 2 * head.room + head.height + rowsOf(table).indexOf(box) * row.step,
    width: right - left - 2 * head.side,
    height: row.height,
  };
}

/** The strip of a box with its name: the head of the shop or of a table, or all of a row. */
export function stripOf(form: Form, box: Box): Sides {
  const { left, top, width, height } = sidesOf(form, box);
  if (isRow(box)) {
    return { left, top, width, height };
  }
  const { head } = form;
  return {
    left: left + head.side,
    top: top + head.room,
    width: width - 2 * head.side,
    height: head.height,
  };
}

/** The place of a person at a box. */
export function placeOf(form: Form, person: Person, box: Box): Sides {
  const { top, height } = stripOf(form, box);
  const { left, people } = form.tables[tableOf(box)];
  return { left: left + people[person], top, width: form.place, height };
}

/**
 * A lock on a whole box goes down over all that is in it. Two tables below each other get one piece, and
 * a table at the side gets its own one.
 */
export function coverOf(form: Form, person: Person, box: Box): readonly Sides[] {
  const start = placeOf(form, person, box);
  if (isRow(box)) {
    return [start];
  }
  const lowest = (table: Table): number => {
    const last = rowsOf(table).at(-1);
    return last === undefined ? 0 : sidesOf(form, last).top + form.row.height;
  };
  const inside = isTable(box) ? [box] : TABLES;
  const below = inside.filter((table) => placeOf(form, person, table).left === start.left);
  const beside = inside.filter((table) => !below.includes(table));
  return [
    { ...start, height: Math.max(...below.map(lowest)) - start.top },
    ...beside.map((table) => {
      const head = placeOf(form, person, table);
      return { ...head, height: lowest(table) - head.top };
    }),
  ];
}
