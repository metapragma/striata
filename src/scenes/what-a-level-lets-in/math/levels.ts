/**
 * The rules: a small shop, the changes of Ben, and what a level lets a reader see of them. A level
 * is a list of the kinds of change that may get in. The words of the standard for the three kinds are
 * "phantom", "non-repeatable read" and "dirty read".
 */
export type Thing = "Book" | "Cap" | "Mug";
/** From the top to the bottom of the picture. The top one gets in first. */
export const THINGS: readonly Thing[] = ["Book", "Cap", "Mug"];

export type Kind = "new row" | "changed value" | "open change";

export interface Change {
  /** The price at the first look. Null: the thing is not in the shop yet. */
  readonly old: number | null;
  /** The price at the second look. */
  readonly now: number;
  readonly kind: Kind;
}
export const SHOP: Readonly<Record<Thing, Change>> = {
  Book: { old: null, now: 19, kind: "new row" },
  Cap: { old: 12, now: 14, kind: "changed value" },
  Mug: { old: 17, now: 21, kind: "open change" },
};
export const isCommitted = (thing: Thing): boolean => SHOP[thing].kind !== "open change";

export type Level = "Serializable" | "Repeatable read" | "Read committed" | "Read uncommitted";
/** From the strongest one to the weakest one, as in the picture from the top to the bottom. */
export const LEVELS: readonly Level[] = [
  "Serializable",
  "Repeatable read",
  "Read committed",
  "Read uncommitted",
];

/** Whose rules: the standard says what a level may let in, and a database can let in less. */
export type Rules = "The standard" | "PostgreSQL";
export const RULES: readonly Rules[] = ["The standard", "PostgreSQL"];

const LETS_IN: Readonly<Record<Rules, Readonly<Record<Level, readonly Kind[]>>>> = {
  "The standard": {
    Serializable: [],
    "Repeatable read": ["new row"],
    "Read committed": ["new row", "changed value"],
    "Read uncommitted": ["new row", "changed value", "open change"],
  },
  PostgreSQL: {
    Serializable: [],
    "Repeatable read": [],
    "Read committed": ["new row", "changed value"],
    "Read uncommitted": ["new row", "changed value"],
  },
};

export const getsIn = (thing: Thing, level: Level, rules: Rules): boolean =>
  LETS_IN[rules][level].includes(SHOP[thing].kind);

/** How many rows of the picture are open, from the top. The wall covers the others. */
export const openRows = (level: Level, rules: Rules): number => LETS_IN[rules][level].length;
