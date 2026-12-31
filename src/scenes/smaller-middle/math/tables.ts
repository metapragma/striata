/** The three tables of the scene, and their joins. The data is our own. */
import { hasBit } from "../../../math/bits";

/** The rows of `speaks` and of `flies` are the same as in the scene "Join: count the rows". */
export const TABLES = {
  speaks: [
    { language: "Danish", id: 10 },
    { language: "English", id: 10 },
    { language: "Polish", id: 10 },
    { language: "Spanish", id: 20 },
    { language: "Spanish", id: 30 },
    { language: "English", id: 50 },
  ],
  flies: [
    { id: 10, code: "OS1", day: "Mon" },
    { id: 10, code: "OS2", day: "Fri" },
    { id: 20, code: "LM7", day: "Mon" },
    { id: 40, code: "OS1", day: "Fri" },
    { id: 50, code: "KV3", day: "Tue" },
    { id: 50, code: "KV4", day: "Fri" },
  ],
  stops: [
    { code: "OS2", city: "Riga" },
    { code: "LM7", city: "Quito" },
    { code: "KV4", city: "Rome" },
  ],
} as const;

export type TableId = keyof typeof TABLES;
export const TABLE_IDS = ["speaks", "flies", "stops"] as const satisfies readonly TableId[];

/** The two tables that a system joins first, and the table that comes after them. */
export interface Order {
  readonly first: readonly [TableId, TableId];
  readonly last: TableId;
}
export const ORDERS = [
  { first: ["speaks", "flies"], last: "stops" },
  { first: ["flies", "stops"], last: "speaks" },
  { first: ["speaks", "stops"], last: "flies" },
] as const satisfies readonly Order[];

/** A row of a join: the index of the row that it has from each table. A table that is not joined yet is not there. */
export type Joined = Partial<Readonly<Record<TableId, number>>>;
/** The rows of each table that are there, by their index. */
export type Rows = Readonly<Record<TableId, readonly number[]>>;

export const ALL_ROWS: Rows = {
  speaks: [...TABLES.speaks.keys()],
  flies: [...TABLES.flies.keys()],
  stops: [...TABLES.stops.keys()],
};

/** Both conditions of the query. A condition counts as soon as both of its tables are there. */
export function fits({ speaks, flies, stops }: Joined): boolean {
  const flight = flies === undefined ? undefined : TABLES.flies[flies];
  return (
    flight === undefined ||
    ((speaks === undefined || TABLES.speaks[speaks]?.id === flight.id) &&
      (stops === undefined || TABLES.stops[stops]?.code === flight.code))
  );
}

/** Each row of a table is a join of one table. */
const rowsOf = (table: TableId, rows: Rows): readonly Joined[] =>
  rows[table].map((row) => ({ [table]: row }));

/** The join of two results: each row with each row, if the pair fits. */
const join = (left: readonly Joined[], right: readonly Joined[]): readonly Joined[] =>
  left.flatMap((a) => right.map((b) => ({ ...a, ...b }))).filter(fits);

const place = ({ speaks = 0, flies = 0, stops = 0 }: Joined): number =>
  100 * speaks + 10 * flies + stops;

/** The rows of the first join: the middle. */
export const middleOf = ({ first: [a, b] }: Order, rows: Rows): readonly Joined[] =>
  join(rowsOf(a, rows), rowsOf(b, rows));

/** The rows of the answer, in the order of the tables. */
export const answerOf = (order: Order, rows: Rows): readonly Joined[] =>
  [...join(middleOf(order, rows), rowsOf(order.last, rows))].sort((a, b) => place(a) - place(b));

/** True: this row of the middle is a part of that row of the answer. */
export const isPart = (part: Joined, whole: Joined): boolean =>
  TABLE_IDS.every((id) => part[id] === undefined || part[id] === whole[id]);

/** Each row of each table, with its bit in the number of the rows that are gone. */
export const BITS = TABLE_IDS.flatMap((table) =>
  ALL_ROWS[table].map((row) => ({ table, row })),
).map((one, i) => ({ ...one, bit: 2 ** i }));
/** All rows are gone. */
export const ALL_GONE = 2 ** BITS.length - 1;

export const isGone = (gone: number, table: TableId, row: number): boolean =>
  BITS.some((one) => one.table === table && one.row === row && hasBit(gone, one.bit));

/** The rows that are left. */
export function rowsLeft(gone: number): Rows {
  const left = (table: TableId) => ALL_ROWS[table].filter((row) => !isGone(gone, table, row));
  return { speaks: left("speaks"), flies: left("flies"), stops: left("stops") };
}

/** The number of rows in the middle, for each order. */
export const sizesOf = (rows: Rows): readonly number[] =>
  ORDERS.map((order) => middleOf(order, rows).length);

export const nameOf = ({ first: [a, b] }: Order): string => `${a} and ${b}`;

/** The orders with the smallest middle, and its size. */
export function fewest(sizes: readonly number[]): {
  readonly size: number;
  readonly orders: readonly number[];
} {
  const size = Math.min(...sizes);
  return { size, orders: [...sizes.keys()].filter((i) => sizes[i] === size) };
}
