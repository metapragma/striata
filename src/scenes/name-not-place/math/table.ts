/**
 * A table that is a tree by id: its rows lie in pages, in the order of the id. One new row comes. If its
 * page is full, the page is cut, and some rows get a new page. An index by name can store the page of
 * each row, or the id of each row. The data is our own.
 */

export interface Pilot {
  readonly id: number;
  readonly name: string;
}

/** The pilots, with the ids of the scene "B-tree: cut the full page". */
export const PILOTS: readonly Pilot[] = [
  { id: 10, name: "Ada" },
  { id: 20, name: "Bo" },
  { id: 30, name: "Chen" },
  { id: 40, name: "Dara" },
  { id: 50, name: "Eli" },
  { id: 60, name: "Finn" },
  { id: 70, name: "Gus" },
];
/** The rows that can come. The film has the first one. By name, each of them comes after the others. */
export const NEWS: readonly [Pilot, ...Pilot[]] = [
  { id: 15, name: "Max" },
  { id: 35, name: "Hana" },
  { id: 80, name: "Ivo" },
];

/** A page has room for this many rows. */
export const ROOM = 4;

/** The table at one moment. */
export interface Table {
  /** The rows in each page, by their ids. The first page is page 1: the number is its place on the disk. */
  readonly pages: readonly (readonly number[])[];
  /**
   * The page above the rows. Between two signs there is one page number. A row with the id of a sign, or
   * with a larger one, is behind the sign.
   */
  readonly signs: readonly number[];
  readonly ways: readonly number[];
}

export const BEFORE: Table = {
  pages: [
    [10, 20, 30, 40],
    [50, 60, 70],
  ],
  signs: [50],
  ways: [1, 2],
};

/** The place of a way in the tree: the number of the signs that an id has passed. */
export const wayTo = ({ signs }: Table, id: number): number =>
  signs.filter((sign) => sign <= id).length;
/** The page that the tree by id gives for an id. */
export const pageByTree = (table: Table, id: number): number => table.ways[wayTo(table, id)] ?? 0;
/** The page in which a row lies. */
export const pageOf = ({ pages }: Table, id: number): number =>
  pages.findIndex((rows) => rows.includes(id)) + 1;
/** The place of a row in its page, from 0 on. */
export const slotOf = (table: Table, id: number): number =>
  (table.pages[pageOf(table, id) - 1] ?? []).indexOf(id);

/** The table after a row has come. A full page is cut: its upper half goes to a new page at the end. */
export function insert(table: Table, id: number): Table {
  const way = wayTo(table, id);
  const page = table.ways[way] ?? 0;
  const rows = [...(table.pages[page - 1] ?? []), id].toSorted((a, b) => a - b);
  const withRows = (now: readonly number[]): readonly (readonly number[])[] =>
    table.pages.map((old, i) => (i === page - 1 ? now : old));
  if (rows.length <= ROOM) {
    return { ...table, pages: withRows(rows) };
  }
  const half = Math.ceil(rows.length / 2);
  const [stay, go] = [rows.slice(0, half), rows.slice(half)];
  return {
    pages: [...withRows(stay), go],
    signs: table.signs.toSpliced(way, 0, go[0] ?? id),
    ways: table.ways.toSpliced(way + 1, 0, table.pages.length + 1),
  };
}

/** What an entry of an index by name stores. */
export interface Entry {
  readonly pilot: Pilot;
  /** The page in which the row was when the entry was made. */
  readonly page: number;
}

/** One new row, and all that follows from it. */
export interface Change {
  readonly news: Pilot;
  readonly after: Table;
  /** The entries in the order of the names. The entry of the new row is the last one. */
  readonly entries: readonly Entry[];
  /** The ids of the rows whose entry has a wrong page now. */
  readonly wrong: readonly number[];
}
export function changeWith(news: Pilot): Change {
  const after = insert(BEFORE, news.id);
  const entries = [
    ...PILOTS.map((pilot) => ({ pilot, page: pageOf(BEFORE, pilot.id) })),
    { pilot: news, page: pageOf(after, news.id) },
  ];
  const wrong = entries
    .filter(({ pilot, page }) => page !== pageOf(after, pilot.id))
    .map(({ pilot }) => pilot.id);
  return { news, after, entries, wrong };
}
/** The change with the row at a place in `NEWS`. */
export const changeAt = (i: number): Change => changeWith(NEWS[i] ?? NEWS[0]);
