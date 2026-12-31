/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { AWAY, type Reach, reachBetween, THERE } from "../../../math/cards";
import { filmWith, forAll, lit, shotsFrom } from "../../../math/film";
import { mixAll, smoother, within } from "../../../math/motion";

/** The left index stores the page of a row, and the right one stores its id. */
export const SIDES = ["page", "id"] as const;
export type Side = (typeof SIDES)[number];

/**
 * The look-ups of the film: the index, the id of the row, and if the page is cut at that time. The last
 * two are the first choice of the person.
 */
export const LOOKS = {
  first: { side: "page", id: 30, isCut: false },
  again: { side: "page", id: 30, isCut: true },
  through: { side: "id", id: 30, isCut: false },
  still: { side: "id", id: 30, isCut: true },
  one: { side: "page", id: 50, isCut: true },
  two: { side: "id", id: 50, isCut: true },
  "own page": { side: "page", id: 40, isCut: true },
  "own id": { side: "id", id: 40, isCut: true },
} as const satisfies Record<
  string,
  { readonly side: Side; readonly id: number; readonly isCut: boolean }
>;
export type LookId = keyof typeof LOOKS;
export const LOOK_IDS = Object.keys(LOOKS) as readonly LookId[];

/** The short texts below the picture. */
export const NOTES = {
  start: "The rows are in pages, in the order of the id.",
  look: "An entry has the name and the page of its row.",
  comes: "It goes between 10 and 20, but page 1 is full.",
  cut: "30 and 40 move to the new page 3.",
  when: "Nobody has changed the old entries.",
  said: "Chen and Dara are in page 3 now.",
  miss: "Chen is not there.",
  each: "Each one that stores the page needs this repair.",
  ids: "Back to the start. The entry of Chen stores the id 30.",
  through: "30 is less than 50, so it is in page 1.",
  recut: "The same cut: 30 and 40 move to page 3.",
  sign: "The ids from 30 to 49 are in page 3 now.",
  still: "The id of Chen is still 30. It leads to page 3 now.",
  price: "After the index: one tree page and one table page.",
  many: "Each row needs its way. A large tree has more floors.",
  stay: "In a table without an order, no cut moves a row.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** The new row is there. */
  readonly comes: number;
  /** The new row goes into its page, and the page is cut for it. */
  readonly cut: number;
  /** The index that stores ids is there, and the tree by id. */
  readonly right: number;
  /** The tree knows the new page. */
  readonly grown: number;
  /** The new row, and the rows that got a new page, are bright. */
  readonly fresh: number;
  readonly moved: number;
  /** The wrong entries have a mark, and their number is below the index. The same for each index. */
  readonly wrong: Readonly<Record<Side, number>>;
  /** The number of the pages that a look-up reads is there. */
  readonly reads: number;
  readonly looks: Readonly<Record<LookId, Reach>>;
  /** The index that the words speak about. */
  readonly speaks: Readonly<Record<Side, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** From 0, the picture of the film, to 1, the picture of the person. */
  readonly own: number;
}

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const speaks = (...sides: readonly Side[]): Partial<Shot> => ({ speaks: lit(SIDES, sides) });
const looks = (...ids: readonly LookId[]): Partial<Shot> => ({
  looks: forAll(LOOK_IDS, (id) => (ids.includes(id) ? THERE : AWAY)),
});
/** Only the entry is bright: the look-up has not started. */
const asks = (id: LookId): Partial<Shot> => ({
  looks: { ...forAll(LOOK_IDS, () => AWAY), [id]: { part: 0, strength: 1 } },
});
const wrong = (...sides: readonly Side[]): Partial<Shot> => ({ wrong: lit(SIDES, sides) });

const ONCE = {
  fresh: 0,
  moved: 0,
  ...looks(),
  notes: lit(NOTE_IDS, []),
} satisfies Partial<Shot>;

const START = {
  comes: 0,
  cut: 0,
  right: 0,
  grown: 0,
  wrong: lit(SIDES, []),
  reads: 0,
  speaks: lit(SIDES, SIDES),
  own: 0,
  ...ONCE,
} as Shot;

/** All shots, in order. */
export const FILM = filmWith(
  shotsFrom(START, ONCE, [
    ["start", { ...asks("first"), ...note("start") }],
    ["look", { ...looks("first"), ...note("look") }],

    ["comes", { comes: 1, fresh: 1, ...note("comes") }],
    ["cut", { cut: 1, fresh: 1, moved: 1, ...note("cut") }],
    ["when", note("when")],
    ["said", { moved: 1, ...wrong("page"), ...note("said") }],
    ["miss", { ...looks("again"), ...note("miss") }],
    ["each", { moved: 1, ...note("each") }],

    ["back", { comes: 0, cut: 0, ...wrong() }],
    ["ids", { right: 1, ...asks("through"), ...speaks("id"), ...note("ids") }],
    ["through", { ...looks("through"), ...note("through") }],
    ["recut", { comes: 1, cut: 1, fresh: 1, moved: 1, ...note("recut") }],
    ["sign", { grown: 1, moved: 1, ...wrong("page"), ...note("sign") }],
    ["still", { ...looks("still"), ...speaks(...SIDES), ...wrong(...SIDES), ...note("still") }],

    ["price", { ...looks("one", "two"), reads: 1, ...note("price") }],
    ["many", { ...looks("one", "two"), ...note("many") }],
    // The table has not changed yet.
    ["stay", { comes: 0, cut: 0, grown: 0, ...wrong(), ...looks("one", "two"), ...note("stay") }],

    ["again", { comes: 1, cut: 1, grown: 1, reads: 0 }],
    ["try", { ...wrong(...SIDES), reads: 1, ...looks("own page", "own id"), own: 1 }],
  ]),
  (before: Shot, after: Shot, k: number): Shot => ({
    ...mixAll(before, after, smoother(k)),
    looks: forAll(LOOK_IDS, (id) => {
      const [from, to] = [before.looks[id], after.looks[id]];
      // An old look-up is away before the next thing moves.
      return reachBetween(from, to, smoother(from.strength > to.strength ? within(k, 0, 0.3) : k));
    }),
  }),
);
