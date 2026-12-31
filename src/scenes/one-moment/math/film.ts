/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { type Film, filmOf, forAll, lit } from "../../../math/film";
import {
  AGAIN,
  BEFORE,
  BETWEEN,
  type Change,
  DAY,
  getsOf,
  momentOf,
  READS,
  type Read,
  ROWS,
  type Row,
  readsFrom,
  versionsOf,
  WAITING,
} from "./store";

/** A version: its row, and its number in the row. 0 is the oldest one. */
export type VersionId = `${Row} ${0 | 1 | 2}`;
export const VERSIONS: readonly { id: VersionId; row: Row; value: number }[] = ROWS.flatMap((row) =>
  versionsOf(row, row === "shirts" ? DAY : [BETWEEN, AGAIN]).map(({ value }, i) => ({
    id: `${row} ${i}` as VersionId,
    row,
    value,
  })),
);
const VERSION_IDS = VERSIONS.map(({ id }) => id);

/** The rows of the two prices. Ada writes a new price first beside its row. */
export type PriceRow = "shop" | "web";
export const PRICE_ROWS: readonly PriceRow[] = ["shop", "web"];

export const NOTES = {
  snapshot: "A snapshot: all prices are from the start of Ben.",
  undo: "Until the end, Ada can still take it back.",
  writers: "Two writers of one price can still have to wait.",
  // The rule is about the start of the oldest reader, not about what a reader still needs.
  room: "The rule: all prices since the start of Ben stay.",
  stock: "Stock is the number of shirts. It changes alone.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

type Span = Readonly<Record<"start" | "end", number>>;

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** The time now. Nothing shows that is after it. */
  readonly now: number;
  /** When each version begins. */
  readonly begins: Readonly<Record<VersionId, number>>;
  /** 1: the store has this version. 0: it was there, and it is gone. */
  readonly kept: Readonly<Record<VersionId, number>>;
  /** 1: the scene talks about this version. */
  readonly light: Readonly<Record<VersionId, number>>;
  /** When Ada writes each new price. It is not a version before the end of her work. */
  readonly draft: Readonly<Record<PriceRow, number>>;
  /** When Ada wants to start, and her work. */
  readonly asks: number;
  readonly ada: Span;
  /** A second work of Ada. */
  readonly again: Span;
  readonly ben: Span;
  /** When Ben reads each row. */
  readonly reads: Readonly<Record<Row, number>>;
  /** 1: Ben goes back from the time of the read to the time of the start. */
  readonly back: Readonly<Record<Row, number>>;
  /** 1: the value that Ben gets shows. */
  readonly got: Readonly<Record<Row, number>>;
  /** 1: the values of Ben are from one moment. */
  readonly one: number;
  /** An upright line at a time, to look at one moment. */
  readonly look: { readonly at: number; readonly shown: number };
  /** 1: the row with the number of shirts is there. */
  readonly third: number;
  /** 1: the answers to the first question, and to the second question, show. */
  readonly when: number;
  readonly which: number;
  /** 1: the times of the clock are buttons, and the person can choose if old prices stay. */
  readonly buttons: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

/** The picture ends a little after the last time of the clock. */
export const TIMES = 6;
export const START = 0.4;
export const END = 6.6;
const NEVER = 99;
const NO_WORK: Span = { start: NEVER, end: NEVER };

const note = (shown: NoteId) => lit(NOTE_IDS, [shown]);
const NO_BACK = lit(ROWS, []);
const BACK = lit(ROWS, ["web", "shirts"]);
const BOTH_PRICES = lit(ROWS, PRICE_ROWS);

type Change_ = Partial<Shot>;

function beginsAt(changes: readonly Change[]): Shot["begins"] {
  return forAll(VERSION_IDS, (id) => {
    const [row, number] = id.split(" ") as [Row, string];
    const from = versionsOf(row, changes)[Number(number)]?.from ?? NEVER;
    return Math.max(from, 0);
  });
}
const readsAt = (reads: readonly Read[]) =>
  forAll(ROWS, (row) => reads.find((read) => read.row === row)?.at ?? NEVER);

const NO_DRAFT: Shot["draft"] = { shop: NEVER, web: NEVER };
const spanOf = (change: Change | undefined): Span =>
  change === undefined ? NO_WORK : { start: change.start, end: change.finish };

/** The picture at a time of a day with these changes. Ben reads the shop, and later the web. */
function during(now: number, changes: readonly Change[], more: Change_ = {}): Shot {
  const [first, second] = changes;
  return {
    now,
    begins: beginsAt(changes),
    kept: lit(VERSION_IDS, VERSION_IDS),
    light: lit(VERSION_IDS, VERSION_IDS),
    draft: NO_DRAFT,
    asks: first?.start ?? NEVER,
    ada: spanOf(first),
    again: spanOf(second),
    ben: { start: READS[0]?.at ?? 0, end: READS[1]?.at ?? 0 },
    reads: readsAt(READS),
    back: NO_BACK,
    got: lit(ROWS, []),
    one: 0,
    look: { at: READS[0]?.at ?? 0, shown: 0 },
    third: 0,
    when: 0,
    which: 0,
    buttons: 0,
    notes: lit(NOTE_IDS, []),
    ...more,
  };
}

const light = (...ids: readonly VersionId[]): Change_ => ({ light: lit(VERSION_IDS, ids) });

/** Ben has read both prices, and each read gave the version that was there. */
const mixed = (now: number, more: Change_ = {}): Shot =>
  during(now, [BETWEEN], { got: BOTH_PRICES, ...light("shop 0", "web 1"), ...more });
/** The same reads, but Ben gets the versions of the start. */
const upright = (now: number, changes: readonly Change[], more: Change_ = {}): Shot =>
  during(now, changes, {
    got: BOTH_PRICES,
    back: BACK,
    one: 1,
    ...light("shop 0", "web 0"),
    ...more,
  });

/** After the first question, the picture shows the moment that the person chose. */
const ANSWERED: readonly Change_[] = [
  {},
  { look: { at: 2, shown: 1 }, ...light("shop 0", "web 0") },
  { look: { at: 5, shown: 1 }, ...light("shop 1", "web 1") },
  {},
];
/** Only the shop price has reached Ben. */
const SHOP = lit(ROWS, ["shop"]);
const EDGE = { look: { at: BETWEEN.finish, shown: 1 } };
const gone = (...ids: readonly VersionId[]) => ({
  kept: lit(
    VERSION_IDS,
    VERSION_IDS.filter((id) => !ids.includes(id)),
  ),
});
const OLD: readonly VersionId[] = ["shop 0", "web 0"];

/** Ada starts before Ben. Only this day shows the prices that she has written and not finished. */
const DRAFT: Shot["draft"] = forAll(
  PRICE_ROWS,
  (row) => BEFORE.writes.find((write) => write.row === row)?.at ?? NEVER,
);
const early = (now: number, more: Change_ = {}): Shot =>
  during(now, [BEFORE], { draft: DRAFT, ...more });

/** Ben is still at work when Ada changes the prices again. */
const long = (now: number, more: Change_ = {}): Shot =>
  upright(now, [BETWEEN, AGAIN], { ben: { start: 2, end: 6.35 }, ...more });

/** `when`: the answer to the first question. 0: none. */
function film(when: number): readonly (readonly [string, Shot])[] {
  return [
    ["shirt", during(1.4, [BETWEEN])],
    ["shop read", during(2.2, [BETWEEN], { got: SHOP, ...light("shop 0") })],
    ["Ada works", during(BETWEEN.finish, [BETWEEN], { got: SHOP })],
    // There is one place for each price, so the old price goes when the new one comes.
    [
      "replaced",
      during(4.75, [BETWEEN], { got: SHOP, ...light("shop 1", "web 1"), ...gone(...OLD) }),
    ],
    ["web read", mixed(5.3, { ...light("web 1"), ...gone(...OLD) })],
    // The question is about the past, so the old prices show again.
    ["when", mixed(5.3, { when: 1 })],
    ["chosen", mixed(5.3, ANSWERED[when])],
    ["edge", mixed(5.3, EDGE)],

    ["old again", during(1.8, [BETWEEN])],
    ["shop again", during(2.2, [BETWEEN], { got: SHOP, ...light("shop 0") })],
    ["Ada works again", during(BETWEEN.finish, [BETWEEN], { got: SHOP })],
    ["beside", during(4.75, [BETWEEN], { got: SHOP })],
    ["web later", during(5.3, [BETWEEN], { got: SHOP, ...light("shop 0", "web 1") })],
    ["stands up", upright(5.3, [BETWEEN], { one: 0 })],
    ["one moment", upright(5.3, [BETWEEN], { notes: note("snapshot") })],

    ["earlier", during(0.8, [BETWEEN])],
    ["earlier, empty", early(0.8)],
    // Ben starts, but the picture does not show yet what he gets.
    ["at work", early(2.2, { reads: { ...readsAt(READS), shop: 2.3 } })],
    ["which", early(2.2, { reads: { ...readsAt(READS), shop: 2.3 }, which: 1 })],
    ["not yet", early(2.2, { got: SHOP, notes: note("undo"), ...light("shop 0") })],
    ["finished", early(4.7, { got: SHOP })],
    ["web after", early(5.3, { got: SHOP, ...light("shop 0", "web 1") })],
    ["still one", upright(5.3, [BEFORE], { draft: DRAFT })],

    // Nobody is at work yet, so the next shot can have another day.
    ["one place again", early(0.8)],
    ["one place, empty", during(0.8, [WAITING], { asks: BETWEEN.start })],
    [
      "waits",
      during(5.15, [WAITING], {
        asks: BETWEEN.start,
        got: BOTH_PRICES,
        one: 1,
        ...light("shop 0", "web 0"),
      }),
    ],
    [
      "after Ben",
      during(6.6, [WAITING], {
        asks: BETWEEN.start,
        got: BOTH_PRICES,
        one: 1,
        ...light("shop 1", "web 1"),
        ...gone(...OLD),
      }),
    ],
    ["stands up again", upright(6.6, [WAITING], { asks: BETWEEN.start })],
    ["no wait", upright(6.6, [BETWEEN], { notes: note("writers") })],

    ["long", long(4.1, { got: SHOP })],
    ["changed again", long(6.2, light(...VERSION_IDS))],
    ["all stay", long(6.2, { notes: note("room"), ...light(...VERSION_IDS) })],
    [
      "old ones go",
      long(6.6, {
        ...light("shop 2", "web 2"),
        ...gone("shop 0", "web 0", "shop 1", "web 1"),
      }),
    ],

    ["new day", { ...dayFrom(2, true), now: 1.4, buttons: 0, notes: note("stock") }],
    ["try", dayFrom(2, true)],
  ];
}

/** The last step: Ben starts at a time that the person chose. */
export function dayFrom(start: number, kept: boolean): Shot {
  const reads = readsFrom(start);
  const gets = getsOf(reads, DAY, kept);
  const moment = momentOf(start, kept);
  const ids = reads.flatMap(({ row }, i) => {
    const number = versionsOf(row, DAY).findIndex(({ from }) => from === gets[i]?.from);
    return [`${row} ${number}` as VersionId];
  });
  const last = ROWS.map((row) => `${row} ${versionsOf(row, DAY).length - 1}` as VersionId);
  const past = VERSION_IDS.filter((id) => !last.includes(id) && !ids.includes(id));
  return during(END, DAY, {
    // Without old versions, only the last ones are there. The ones that Ben read show too.
    ...(kept ? {} : gone(...past)),
    asks: NEVER,
    ada: NO_WORK,
    again: NO_WORK,
    ben: { start, end: start + ROWS.length - 1 },
    reads: readsAt(reads),
    back: kept ? BACK : NO_BACK,
    got: lit(ROWS, ROWS),
    one: moment === null ? 0 : 1,
    // Without old versions, a line shows the moment at which the values were true together.
    look: { at: moment ?? start, shown: kept || moment === null ? 0 : 1 },
    third: 1,
    buttons: 1,
    ...light(...ids),
  });
}

const PLAIN = filmOf(film(0));
const FILMS = ANSWERED.map((_, when) => filmOf(film(when)));

/** The film after this answer to the first question. 0: no answer. */
export const filmAfter = (when: number): Film<Shot> => FILMS[when] ?? PLAIN;

/** The number of a shot, for the timeline. */
export const shotOf = PLAIN.numberOf;
