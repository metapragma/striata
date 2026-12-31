/**
 * The search for the best order of the joins. It keeps one number for each set of tables: the fewest
 * rows that its joins can make. A set is cut into two smaller sets in each way, and their numbers are
 * there already.
 */
import { joinAll, TABLE_IDS, type TableId, type Week } from "./tables";

/** The tables of a set, in their order. The key has the same names. */
export type TableSet = readonly TableId[];
export const keyOf = (set: TableSet): string => set.join(" ");

/** All ways to take `n` things from a list. */
const choose = <T>(from: readonly T[], n: number): readonly (readonly T[])[] =>
  n === 0
    ? [[]]
    : from.flatMap((one, i) => choose(from.slice(i + 1), n - 1).map((rest) => [one, ...rest]));

/** All sets of the tables: first the single tables, then the pairs, and so on. */
export const SETS: readonly TableSet[] = TABLE_IDS.flatMap((_, i) => choose(TABLE_IDS, i + 1));
export const ALL = "speaks flies stops hotels";

/** All ways to cut a set into two parts. The first table is always in the first part, so no cut comes two times. */
export const cutsOf = ([first, ...others]: TableSet): readonly (readonly [TableSet, TableSet])[] =>
  first === undefined
    ? []
    : others.flatMap((_, n) =>
        choose(others, n).map((some) => {
          const part = [first, ...some];
          return [part, others.filter((table) => !part.includes(table))] as const;
        }),
      );

export interface Cut {
  /** The keys of the two parts. */
  readonly parts: readonly [string, string];
  /** The fewest rows for each part. */
  readonly before: readonly [number, number];
  /** The rows of the last join, and all rows together. */
  readonly last: number;
  readonly all: number;
}
/** What the search knows about a set. */
export interface Card {
  readonly key: string;
  readonly set: TableSet;
  /** The rows of the set: the same for each cut. */
  readonly rows: number;
  readonly cuts: readonly Cut[];
  /** The place of the best cut in the list, and the fewest rows that the joins of this set can make. */
  readonly best: number;
  readonly fewest: number;
}
export type Cards = ReadonlyMap<string, Card>;

/** One card for each set. The cards of the smaller sets are ready when a larger set needs them. */
export function searchIn(week: Week): Cards {
  const cards = new Map<string, Card>();
  for (const set of SETS) {
    const rows = joinAll(week, set).length;
    const cuts = cutsOf(set).map((both): Cut => {
      const parts = [keyOf(both[0]), keyOf(both[1])] as const;
      const before = [cards.get(parts[0])?.fewest ?? 0, cards.get(parts[1])?.fewest ?? 0] as const;
      return { parts, before, last: rows, all: before[0] + before[1] + rows };
    });
    // To read one table is the same work in each order, so it does not count.
    const fewest = cuts.length === 0 ? 0 : Math.min(...cuts.map(({ all }) => all));
    const best = cuts.findIndex(({ all }) => all === fewest);
    cards.set(keyOf(set), { key: keyOf(set), set, rows, cuts, best, fewest });
  }
  return cards;
}

/** An order of joins: a table, or a join of two orders with its number of rows. */
export type Way =
  | { readonly key: string; readonly parts: null }
  | { readonly key: string; readonly parts: readonly [Way, Way]; readonly rows: number };

/** The best order for a set: its best cut, and the best orders of the two parts. */
export function bestWay(cards: Cards, key: string): Way {
  const card = cards.get(key);
  const cut = card?.cuts[card.best];
  return card === undefined || cut === undefined
    ? { key, parts: null }
    : { key, parts: [bestWay(cards, cut.parts[0]), bestWay(cards, cut.parts[1])], rows: card.rows };
}
/** The best order of one set, joined with the best order of another set. */
export function together(cards: Cards, a: string, b: string): Way {
  const names = `${a} ${b}`.split(" ");
  const key = keyOf(TABLE_IDS.filter((table) => names.includes(table)));
  return { key, parts: [bestWay(cards, a), bestWay(cards, b)], rows: cards.get(key)?.rows ?? 0 };
}
/** The order that joins the tables one after the other, as they stand. */
export function oneByOne(cards: Cards, set: TableSet): Way {
  const [last, before] = [set.at(-1), set.slice(0, -1)];
  const key = keyOf(set);
  return last === undefined || before.length === 0
    ? { key, parts: null }
    : {
        key,
        parts: [oneByOne(cards, before), { key: last, parts: null }],
        rows: cards.get(key)?.rows ?? 0,
      };
}
/** The keys of all sets in an order. */
export const setsIn = ({ key, parts }: Way): readonly string[] => [
  key,
  ...(parts ?? []).flatMap(setsIn),
];
/** All rows that the joins of an order make. */
export const rowsOf = (way: Way): number =>
  way.parts === null ? 0 : way.rows + rowsOf(way.parts[0]) + rowsOf(way.parts[1]);

/** The short way without cards: always make the join with the fewest rows next. */
export function smallestFirst(cards: Cards): Way {
  let parts: readonly Way[] = TABLE_IDS.map((key) => ({ key, parts: null }));
  while (parts.length > 1) {
    const pairs = choose(parts, 2).flatMap(([a, b]) => {
      const names = `${a?.key} ${b?.key}`.split(" ");
      const key = keyOf(TABLE_IDS.filter((table) => names.includes(table)));
      return a === undefined || b === undefined
        ? []
        : [{ key, parts: [a, b] as const, rows: cards.get(key)?.rows ?? 0 }];
    });
    const fewest = Math.min(...pairs.map(({ rows }) => rows));
    const next = pairs.find(({ rows }) => rows === fewest);
    if (next === undefined) {
      break;
    }
    parts = [...parts.filter((part) => !next.parts.includes(part)), next];
  }
  return parts[0] ?? { key: ALL, parts: null };
}

/** All orders for `n` tables. A new table can join each table or join of an order: 2n - 3 places. */
export const ordersFor = (n: number): number => (n < 3 ? 1 : (2 * n - 3) * ordersFor(n - 1));
/** All cuts of all sets of `n` tables: each table is in the first part, in the second part, or in no part. */
export const cutsFor = (n: number): number => (3 ** n - 2 ** (n + 1) + 1) / 2;
