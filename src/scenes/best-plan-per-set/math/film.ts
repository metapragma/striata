/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { AWAY, type Reach, THERE } from "../../../math/cards";
import { filmWith, forAll, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, smooth, smoother, within } from "../../../math/motion";
import { ALL } from "./search";

/** The set of three tables that the film looks at first. */
export const THREE = "speaks flies stops";
/** The lists of cuts in the film. */
export const LISTS = [THREE, ALL] as const;
export type ListId = (typeof LISTS)[number];

/** The groups of cards that come together. */
export const GROUPS = ["pairs", "three", "threes", "all"] as const;
export type Group = (typeof GROUPS)[number];

/** The short texts below the picture. */
export const NOTES = {
  start: "In the end, each order gives the same 4 rows.",
  one: "Its joins make 9 rows, then 5, and then 4.",
  many: "Left and right are the same here, so 15 and not 120.",
  pairs: "Its number: the rows of the join, from an estimate.",
  three: "Cut the set in two. Each part has its number already.",
  ask: "14 in all: first speaks and flies, and then stops.",
  said: "So the join with hotels makes 4 more rows for each.",
  keep: "If only rows count, the other two can never win.",
  threes: "Each card keeps its best sum and the cut that made it.",
  all: "The numbers of the parts are there already.",
  won: "Its parts are the best orders of smaller sets.",
  unused: "You know this only at the end. So each card is made.",
  four: "There are 15 orders, but 25 cuts: 6 + 4 × 3 + 7.",
  ten: "There are 34,459,425 orders, but only 28,501 cuts.",
  sorted: "If sorted rows help later, keep the best of them too.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** The cards that are there, and the ones that have their number. */
  readonly cards: Readonly<Record<Group, number>>;
  readonly known: Readonly<Record<Group, number>>;
  /** The cuts of a set come one after the other. `part` 1: all are there. */
  readonly lists: Readonly<Record<ListId, Reach>>;
  /** The best cut in a list is bright, and the others are quiet. */
  readonly best: Readonly<Record<ListId, number>>;
  /** The rows of the join with the last table are beside the three cuts. */
  readonly later: number;
  /** An order as boxes in boxes: the first one of the film, another one, and the best one. */
  readonly one: number;
  readonly two: number;
  readonly won: number;
  /** Only the card of three tables has a line around it. */
  readonly unused: number;
  /** The table with the numbers of orders and cuts: for four tables, and for more. */
  readonly work: number;
  readonly more: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** From 0, the picture of the film, to 1, the picture of the person. */
  readonly own: number;
}

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const cards = (...groups: readonly Group[]): Partial<Shot> => ({ cards: lit(GROUPS, groups) });
const known = (...groups: readonly Group[]): Partial<Shot> => ({ known: lit(GROUPS, groups) });
const lists = (...ids: readonly ListId[]): Partial<Shot> => ({
  lists: forAll(LISTS, (id) => (ids.includes(id) ? THERE : AWAY)),
});
const best = (...ids: readonly ListId[]): Partial<Shot> => ({ best: lit(LISTS, ids) });

const ONCE = { notes: lit(NOTE_IDS, []), later: 0, unused: 0 } satisfies Partial<Shot>;
const START = {
  ...cards(),
  ...known(),
  ...lists(),
  ...best(),
  one: 0,
  two: 0,
  won: 0,
  work: 0,
  more: 0,
  own: 0,
  ...ONCE,
} as Shot;

/** All shots, in order. */
export const FILM = filmWith(
  shotsFrom(START, ONCE, [
    ["start", note("start")],
    ["one", { one: 1, ...note("one") }],
    ["many", { two: 1, ...note("many") }],

    ["pairs", { one: 0, two: 0, ...cards("pairs"), ...known("pairs"), ...note("pairs") }],

    ["three", { ...cards("pairs", "three"), ...lists(THREE), ...note("three") }],
    ["ask", note("ask")],
    ["said", { later: 1, ...note("said") }],
    ["keep", { ...best(THREE), ...known("pairs", "three"), ...note("keep") }],

    [
      "threes",
      {
        ...lists(),
        ...best(),
        ...cards("pairs", "three", "threes"),
        ...known("pairs", "three", "threes"),
        ...note("threes"),
      },
    ],
    ["all", { ...cards(...GROUPS), ...lists(ALL), ...note("all") }],
    ["won", { ...best(ALL), ...known(...GROUPS), won: 1, ...note("won") }],
    ["unused", { unused: 1, ...note("unused") }],

    ["four", { ...lists(), ...best(), work: 1, ...note("four") }],
    ["ten", { more: 1, ...note("ten") }],
    ["sorted", note("sorted")],

    ["try", { work: 0, ...lists(ALL), ...best(ALL), own: 1 }],
  ]),
  (before: Shot, after: Shot, k: number): Shot => {
    // What stands beside the cards is away before the next thing comes to its place.
    const [goes, comes] = [smoother(within(k, 0, 0.3)), within(k, 0.3, 1)];
    return {
      ...mixAll(before, after, smoother(k)),
      work: mix(before.work, after.work, before.work > after.work ? goes : smoother(comes)),
      lists: forAll(LISTS, (id): Reach => {
        const [from, to] = [before.lists[id], after.lists[id]];
        // The cuts come in even steps.
        return from.strength < to.strength
          ? { part: comes, strength: smooth(within(comes, 0, 0.06)) }
          : { ...from, strength: mix(from.strength, to.strength, goes) };
      }),
    };
  },
);
