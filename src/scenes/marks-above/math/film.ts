/** The shots of the scene, in order, and the notes. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import {
  type Box,
  looksFor,
  type RowName,
  rowsOf,
  stopOf,
  type Table,
  type Wish,
  wayTo,
} from "./locks";

/** Two parts for each note: on a phone, each part has its own line. */
export const NOTES = {
  free: ["All other rows are free:", "somebody else can work on them."],
  single: [
    "He wants one lock on the whole table,",
    `not ${rowsOf("prices").length} locks, one on each row.`,
  ],
  looks: [
    `If no row had a lock, he would look at all ${rowsOf("prices").length}.`,
    "A real table can have millions of rows.",
  ],
  inside: ["A mark says: I work inside, or want to.", "It does not say on which row."],
  first: ["He wants the prices, not the whole shop.", "So here, a mark is enough."],
  two: ["He wants all rows, and she changes one.", "Only 2 looks, also with a million rows."],
  name: ["The name of a mark is intention lock:", "it says that a lock inside will follow."],
  order: ["If her mark went first, Ben could come", "too early. All can also go at once."],
  one: ["His one lock is on all rows.", "So he needs no lock on a row."],
  both: ["She wants the hat again. But her mark", "cannot come on the table."],
  rows: ["He wants one row, not the whole table.", "So only the row itself can decide."],
  same: ["Now both want the same row,", "and both want to change it."],
  readers: ["Two people who only read", "do not disturb each other."],
  rule: ["In all other cases on one box,", "the second person must wait."],
} as const satisfies Record<string, readonly [string, string]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** A person on the way in. */
export interface Walk {
  /** What the person wants. Between two shots it is the wish of the first one, so a new wish needs its own shot. */
  readonly wish: Wish;
  /**
   * How far in: 0 is outside, 1 is at the shop, 2 at a table, 3 at a row. One more part, and the person
   * has the lock: it is bright then, and on a whole table or shop it goes down over all rows.
   */
  readonly way: number;
  /** 1: the person must wait here. */
  readonly waits: number;
  /** The person goes out from here next, and lets go from the inside out. Null: the next way is in. */
  readonly from: Box | null;
}

export interface Shot {
  readonly Ada: Walk;
  readonly Ben: Walk;
  /** 1: people leave marks on their way in. */
  readonly marks: number;
  /** The number of the rows that Ben has looked at. */
  readonly looks: number;
  /** 1: his looks can be seen. They go all at once, and he does not take them back one by one. */
  readonly looked: number;
  /** 1: a line around the head that the scene talks about. */
  readonly frames: Readonly<Record<"shop" | Table, number>>;
  /** 1: the hat has its new price. */
  readonly priced: number;
  /** 1: Ben has the sum of all prices. */
  readonly sum: number;
  /** 1: the answers to the question. */
  readonly asks: number;
  /** 1: the names are places for a click, and the buttons are there. */
  readonly buttons: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

/** How far in a person is who has the wanted lock. */
export const allTheWay = ({ box }: Wish): number => wayTo(box).length + 1;

const at = (box: Box, work: Wish["work"], way: number, waits = 0): Walk => ({
  wish: { box, work },
  way,
  waits,
  from: null,
});
const having = (box: Box, work: Wish["work"]): Walk => at(box, work, allTheWay({ box, work }));
/** The last picture before the person goes out. It looks the same: only the next way is another one. */
const thenOut = (walk: Walk): Walk => {
  const path = wayTo(walk.wish.box);
  return { ...walk, from: path[Math.min(walk.way, path.length) - 1] ?? null };
};
const [OUTSIDE, SHOP, TABLE, ROW] = [0, 1, 2, 3];
const HAT: RowName = "hat";

const FRAMES = ["shop", "prices", "orders"] as const;
const START: Shot = {
  Ada: at(HAT, "changes", OUTSIDE),
  Ben: at("prices", "reads", OUTSIDE),
  marks: 0,
  looks: 0,
  looked: 1,
  frames: lit(FRAMES, []),
  priced: 0,
  sum: 0,
  asks: 0,
  buttons: 0,
  notes: lit(NOTE_IDS, []),
};
const ONCE: Partial<Shot> = {
  notes: START.notes,
  frames: START.frames,
  sum: 0,
  asks: 0,
};
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const frame = (box: "shop" | Table) => ({ frames: lit(FRAMES, [box]) });

/** Outside again. A person who has waited goes out quietly: only the next wish makes the person bright. */
const outside = (walk: Walk): Walk => ({ ...walk, way: OUTSIDE, from: null });

const ADA = thenOut(having(HAT, "changes"));
const BEN = thenOut(having("prices", "reads"));
const BEN_WAITS = thenOut(at("prices", "reads", TABLE, 1));
const ADA_WAITS = thenOut(at(HAT, "changes", TABLE, 1));
const HAT_WAITS = thenOut(at(HAT, "changes", ROW, 1));
const ADA_READS = thenOut(having(HAT, "reads"));
const ALL_WAITS = thenOut(at("prices", "changes", TABLE, 1));

const SHOTS = shotsFrom<Shot>(START, ONCE, [
  ["shop", {}],
  ["Ada locks", { Ada: ADA, ...note("free") }],
  ["Ben wants", { Ben: at("prices", "reads", TABLE), ...note("single") }],
  ["looks", { looks: looksFor(HAT) }],
  ["found", { Ben: BEN_WAITS, ...note("looks") }],

  ["out", { Ada: outside(ADA), Ben: outside(BEN_WAITS), looked: 0 }],
  ["with marks", { Ben: outside(BEN), marks: 1, looks: 0 }],
  ["Ada at the shop", { Ada: at(HAT, "changes", SHOP) }],
  ["Ada at the table", { Ada: at(HAT, "changes", TABLE) }],
  ["Ada at the hat", { Ada: ADA }],
  ["marks", note("inside")],
  ["Ben marks the shop", { Ben: at("prices", "reads", TABLE), ...frame("shop"), ...note("first") }],
  ["Ben waits", { Ben: at("prices", "reads", TABLE, 1), ...frame("prices"), ...note("two") }],
  ["name", { ...frame("prices"), ...note("name") }],

  ["new price", { priced: 1 }],
  ["row first", { Ada: { ...ADA, way: TABLE }, ...note("order") }],
  ["marks last", { Ada: outside(ADA) }],
  ["Ben has all", { Ben: BEN, sum: 1 }],
  ["one lock", note("one")],
  ["Ada comes again", { Ada: at(HAT, "changes", TABLE) }],
  ["Ada waits", { Ada: ADA_WAITS, ...note("both") }],

  ["next day", { Ada: outside(ADA_WAITS), Ben: outside(BEN) }],
  ["next day, belt", { Ada: outside(ADA), Ben: at("belt", "changes", OUTSIDE) }],
  ["Ada again", { Ada: ADA }],
  ["Ben, belt", { Ben: at("belt", "changes", TABLE) }],
  ["ask", { asks: 1 }],
  ["other row", { Ben: thenOut(having("belt", "changes")), ...note("rows") }],
  ["Ben out of the belt", { Ben: at("belt", "changes", OUTSIDE) }],
  ["Ben, hat", { Ben: at(HAT, "changes", OUTSIDE) }],
  ["Ben at the hat", { Ben: at(HAT, "changes", ROW) }],
  ["same row", { Ben: HAT_WAITS, ...note("same") }],

  ["third day", { Ada: outside(ADA), Ben: outside(HAT_WAITS) }],
  ["third day, read", { Ada: outside(ADA_READS), Ben: outside(BEN) }],
  ["Ada reads", { Ada: ADA_READS }],
  ["Ben reads", { Ben: BEN, ...note("readers") }],
  ["Ben out", { Ben: outside(BEN) }],
  ["Ben out, change", { Ben: at("prices", "changes", OUTSIDE) }],
  ["Ben comes again", { Ben: at("prices", "changes", TABLE) }],
  ["Ben changes", { Ben: ALL_WAITS, ...frame("prices") }],
  ["both read", {}],
  ["two marks", { ...frame("shop"), ...note("rule") }],

  ["last day", { Ada: outside(ADA_READS), Ben: outside(ALL_WAITS) }],
  ["last day, hat", { Ada: outside(ADA), Ben: outside(BEN) }],
  ["try", { Ada: having(HAT, "changes"), buttons: 1 }],
]);

export const FILM = filmOf(SHOTS);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
/** The last shot is the picture of the person. */
export const LAST = FILM.at(FILM.names.length - 1);

/** The last step: Ada is at the hat, and Ben goes in as far as he can. Null: he wants nothing yet. */
export function tried(work: Wish["work"], wish: Wish | null): Shot {
  const Ada = having(HAT, work);
  if (wish === null) {
    return { ...LAST, Ada };
  }
  const stop = stopOf(wish, Ada.wish);
  const way = stop === null ? allTheWay(wish) : wayTo(stop).length;
  const Ben = at(wish.box, wish.work, way, stop === null ? 0 : 1);
  return { ...LAST, Ada, Ben };
}
