/**
 * The rules: boxes in boxes, and the locks of a person on the way in. A shop has two tables, and each
 * table has rows. A person who wants a box leaves a mark on each box around it, from the outside in,
 * and then locks the box itself.
 */
export const TABLES = ["prices", "orders"] as const;
export type Table = (typeof TABLES)[number];

interface Row {
  readonly name: string;
  readonly says: string;
}
export const ROWS = {
  prices: [
    { name: "shirt", says: "60" },
    { name: "belt", says: "20" },
    { name: "socks", says: "10" },
    { name: "scarf", says: "25" },
    { name: "hat", says: "30" },
    { name: "gloves", says: "15" },
  ],
  orders: [
    { name: "Mia", says: "belt" },
    { name: "Leo", says: "hat" },
    { name: "Zoe", says: "shirt" },
  ],
} as const satisfies Record<Table, readonly Row[]>;
export type RowName = (typeof ROWS)[Table][number]["name"];
export type Box = "shop" | Table | RowName;

export const rowsOf = (table: Table): readonly RowName[] => ROWS[table].map(({ name }) => name);
export const BOXES: readonly Box[] = [
  "shop",
  ...TABLES.flatMap((table): readonly Box[] => [table, ...rowsOf(table)]),
];
export const isTable = (box: Box): box is Table => TABLES.some((table) => table === box);
export const isRow = (box: Box): box is RowName => box !== "shop" && !isTable(box);

/** The box around a box. Null: nothing is around the shop. */
export const around = (box: Box): Box | null =>
  box === "shop"
    ? null
    : isTable(box)
      ? "shop"
      : (TABLES.find((table) => rowsOf(table).some((row) => row === box)) ?? null);

/** The boxes on the way in, from the shop to the box itself. */
export function wayTo(box: Box): readonly Box[] {
  const outer = around(box);
  return outer === null ? [box] : [...wayTo(outer), box];
}

export type Work = "reads" | "changes";
/** What a person wants: a box, to read all of it or to change all of it. */
export interface Wish {
  readonly box: Box;
  readonly work: Work;
}

/** A lock on a box. `all`: a lock on all of the box. Not `all`: a mark, the person works somewhere inside. */
export interface Lock {
  readonly all: boolean;
  readonly work: Work;
}

/** Two locks of two people on one box collide only if one wants all of it, and one changes. */
export const agree = (a: Lock, b: Lock): boolean =>
  !(a.all || b.all) || !(a.work === "changes" || b.work === "changes");

/** The lock that a person needs on a box of the way. Null: the box is not on the way. */
export function lockOn({ box, work }: Wish, on: Box): Lock | null {
  return wayTo(box).includes(on) ? { all: on === box, work } : null;
}

/** The first box on the way in where a person must wait for another one, who has all of the own locks. Null: nobody waits. */
export function stopOf(wish: Wish, other: Wish): Box | null {
  const stop = wayTo(wish.box).find((box) => {
    const [mine, held] = [lockOn(wish, box), lockOn(other, box)];
    return mine !== null && held !== null && !agree(mine, held);
  });
  return stop ?? null;
}

/** The hat gets a new price from Ada. */
export const HAT = { before: "30", after: "35" } as const;
/** The sum of the prices, after the change of Ada. */
export const SUM = ROWS.prices.reduce(
  (sum, { name, says }) => sum + Number(name === "hat" ? HAT.after : says),
  0,
);
/** Without marks, Ben looks at the rows from the top until he finds a lock. */
export const looksFor = (row: RowName): number => rowsOf("prices").indexOf(row) + 1;
