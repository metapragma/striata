/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmWith, forAll, lit, shotsFrom } from "../../../math/film";
import { getsIn, type Level, openRows, type Rules, THINGS, type Thing } from "./levels";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  same: ["Both looks are in one transaction."],
  stronger: ["Serializable promises more: the result is", "as if people work one after the other."],
  waits: [
    "The picture shows a snapshot. With locks,",
    "Ben must wait, and the shop stays the same.",
  ],
  rules: ["These are the rules of the SQL standard."],
  search: ["If Ada searches by price, a new price", "can also bring a new row."],
  usual: ["PostgreSQL uses this level", "if nobody chooses one."],
  permits: ["The SQL standard permits the new row.", "It does not say that it must come."],
  names: ["One name can mean different things", "in two databases."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export type Column = "first" | "shop" | "second";
/** A price in the picture: its column and its row. */
export type Cell = `${Column} ${Thing}`;
export const CELLS: readonly Cell[] = (["first", "shop", "second"] as const).flatMap((column) =>
  THINGS.map((thing): Cell => `${column} ${thing}`),
);

/** The state of the picture at a moment of rest. */
export interface Shot {
  /** 1: Ada has looked. */
  readonly looks: { readonly first: number; readonly second: number };
  /** 1: the second look has its prices. Before that, its places are empty. */
  readonly seen: number;
  /** 1: the price in the shop is the one of Ben. */
  readonly changed: Readonly<Record<Thing, number>>;
  /** 1: a word below the price says if it is committed. */
  readonly tags: Readonly<Record<Thing, number>>;
  readonly wall: number;
  /** The level that is chosen. */
  readonly level: Level | null;
  /** How many rows are open, from the top. */
  readonly open: number;
  /** 1: the price of Ben is in the second look. */
  readonly inside: Readonly<Record<Thing, number>>;
  /** The prices that the caption talks about. */
  readonly bright: Readonly<Record<Cell, number>>;
  /** Whose rules the wall follows, if the person can see the choice. */
  readonly rules: Rules | null;
  readonly notes: Readonly<Record<NoteId, number>>;
  readonly asks: number;
  readonly buttons: number;
}

/** The picture between two shots: how far it is from the first one to the second one, from 0 to 1. */
export interface Moment {
  readonly before: Shot;
  readonly after: Shot;
  readonly k: number;
}

const things = (...all: readonly Thing[]) => lit(THINGS, all);
const cells = (...all: readonly Cell[]) => ({ bright: lit(CELLS, all) });
const column = (...all: readonly Column[]) =>
  cells(...CELLS.filter((cell) => all.some((one) => cell.startsWith(one))));
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
/** The level is chosen, and the wall has its height for it. */
const atLevel = (level: Level, rules: Rules) => ({
  level,
  open: openRows(level, rules),
  inside: forAll(THINGS, (thing) => (getsIn(thing, level, rules) ? 1 : 0)),
});

const START: Shot = {
  looks: { first: 0, second: 0 },
  seen: 0,
  changed: things(),
  tags: things(),
  wall: 0,
  level: null,
  open: 0,
  inside: things(),
  ...column("shop"),
  rules: null,
  notes: lit(NOTE_IDS, []),
  asks: 0,
  buttons: 0,
};
/** A note and a question are there for one shot only. */
const ONCE = { notes: START.notes, asks: 0 };

export const FILM = filmWith<Shot, Moment>(
  [
    ["start", START],
    ...shotsFrom<Shot>(START, ONCE, [
      ["first look", { looks: { first: 1, second: 0 }, ...column("first", "shop") }],
      ["book", { changed: things("Book"), ...cells("shop Book") }],
      ["book committed", { tags: things("Book") }],
      ["cap", { changed: things("Book", "Cap"), ...cells("shop Cap") }],
      ["cap committed", { tags: things("Book", "Cap") }],
      ["mug", { changed: things(...THINGS), ...cells("shop Mug") }],
      ["open change", { tags: things(...THINGS) }],
      ["second look", { looks: { first: 1, second: 1 }, ...cells(), ...note("same") }],

      ["wall", { wall: 1 }],
      ["serializable", { level: "Serializable" }],
      ["nothing in", { seen: 1, ...column("first", "second") }],
      ["how", note("waits")],
      ["stronger", { ...cells(), ...note("stronger") }],

      ["repeatable read", { level: "Repeatable read", open: 1, ...note("rules") }],
      ["ask", { asks: 1 }],
      ["book in", { inside: things("Book"), ...cells("shop Book", "second Book") }],
      ["old rows", cells("first Mug", "first Cap", "second Mug", "second Cap")],
      ["one more", { ...cells("second Book"), ...note("search") }],

      ["read committed", { level: "Read committed", open: 2, ...cells() }],
      ["cap in", { inside: things("Book", "Cap"), ...cells("shop Cap", "second Cap") }],
      [
        "usual",
        { ...cells("shop Cap", "shop Book", "second Cap", "second Book"), ...note("usual") },
      ],
      ["read uncommitted", { level: "Read uncommitted", open: 3, ...cells() }],
      ["mug in", { inside: things(...THINGS), ...cells("shop Mug", "second Mug") }],
      ["back", { changed: things("Book", "Cap"), tags: things("Book", "Cap") }],

      [
        "again",
        {
          changed: things(...THINGS),
          tags: things(...THINGS),
          ...atLevel("Repeatable read", "The standard"),
          ...cells("shop Book", "second Book"),
        },
      ],
      ["may", note("permits")],
      [
        "less",
        { ...atLevel("Repeatable read", "PostgreSQL"), rules: "PostgreSQL", ...note("names") },
      ],
      ["try", { buttons: 1, ...column("first", "shop", "second") }],
    ]),
  ],
  (before, after, k) => ({ before, after, k }),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** The last step: the level and the rules that the person chooses. */
export interface Choice {
  readonly level: Level;
  readonly rules: Rules;
}
/** What the last step shows before the first click. */
export const FIRST: Choice = { level: "Repeatable read", rules: "PostgreSQL" };

export const tried = ({ level, rules }: Choice): Shot => ({
  ...FILM.at(shotOf("try")).after,
  ...atLevel(level, rules),
  rules,
});
