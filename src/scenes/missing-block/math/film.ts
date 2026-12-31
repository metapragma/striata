/** The shots of the scene, in order, and the picture between two shots. */
import { filmWith, forAll, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, smooth, smoother, staggered, within } from "../../../math/motion";
import { numberNow } from "../../../math/recovery/parts";
import {
  bitOf,
  CHANGED,
  COLUMNS,
  type Column,
  DISKS,
  type Disk,
  EXTRA,
  FIRST,
  flipped,
  isData,
  LATER,
  OTHER_PAIR,
  onesIn,
  type Prices,
  type Rows,
  rowsOf,
  WRONG,
} from "./disks";

/** The short texts. In the tall form, each of them has two lines. */
export const NOTES = {
  lost: ["No other disk has this price.", ""],
  copies: ["Each disk is full, so copies of all", "four prices would need four more disks."],
  bits: ["Here, a row has six bits.", "A row on a real disk has thousands."],
  copy: ["The extra row is no copy of a disk.", "It is one more row for all four."],
  works: ["The numbers now count only the 1s", "of the disks that still work."],
  even: ["The lost bit does not copy the others.", "It makes the column even again."],
  repair: ["The repair reads all the other disks", "and writes the row to a new disk."],
  any: ["The extra disk can break, too.", "The same rule makes its row again."],
  name: ["The rule is called XOR: a bit is 1", "if the others have an odd number of 1s."],
  reads: ["The old and the new row of disk 3 say", "which extra bits must change."],
  turns: ["A disk has many rows. So in RAID 5, each", "disk has the extra row for some of them."],
  pairs: ["In each column, two answers fit:", "2 × 2 × 2 × 2 × 2 × 2 = 64 pairs."],
  six: ["It has another rule. So any two lost", "disks can come back."],
  column: ["You saw it. But the rule only knows", "the column, and not the disk."],
  place: ["It does not answer. A wrong bit hides", "if the disk reports no error."],
  own: ["Click the name of a disk: it breaks.", "Click a bit: it changes."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The words beside a disk. */
export type Status = "" | "broken" | "made again" | "used" | "not read";
/** Cells with a line around them: the bits that change, and the bits that can be wrong. */
export const MARKS = ["changed", "follow", "wrong", "any"] as const;
export type Mark = (typeof MARKS)[number];
export const marked = (mark: Mark, disk: Disk, column: Column): boolean =>
  mark === "any" || mark === "wrong"
    ? column === WRONG && (mark === "any" || disk === 1)
    : disk === (mark === "changed" ? 3 : EXTRA) && CHANGED.includes(column);

type OfDisks<Value> = Readonly<Record<Disk, Value>>;

export interface Shot {
  readonly rows: Rows;
  /** How many columns of each row are there, from the left. 0: the disk is broken, or it is still empty. */
  readonly filled: OfDisks<number>;
  /** True: the columns of a row come one after the other, by the rule. False: they come together. */
  readonly byRule: boolean;
  /** 0: each price is a number on a card. 1: it is a row of bits. */
  readonly bits: number;
  /** 1: the extra disk is there. */
  readonly extra: number;
  readonly counts: number;
  /** The column with the band. 0: there is none. */
  readonly band: number;
  /** 1: the lost bit in the band has a question mark. */
  readonly asked: number;
  /** 1: all lost bits have a question mark. */
  readonly unknown: number;
  /** 1: the row comes from the other rows. */
  readonly found: OfDisks<number>;
  /** 0: the scene does not talk about this disk. */
  readonly bright: OfDisks<number>;
  /** A price that only fits has a question mark. */
  readonly prices: "sure" | "guess";
  readonly status: OfDisks<Status>;
  readonly marks: Readonly<Record<Mark, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const FULL = COLUMNS.length;
const all = <Value>(value: Value): OfDisks<Value> => forAll(DISKS, () => value);
const some = <Value>(others: Value, own: Partial<OfDisks<Value>>): OfDisks<Value> => ({
  ...all(others),
  ...own,
});

const [first, later] = [rowsOf(FIRST), rowsOf(LATER)];
const START: Shot = {
  rows: first,
  filled: some(FULL, { [EXTRA]: 0 }),
  byRule: true,
  bits: 0,
  extra: 0,
  counts: 0,
  band: 0,
  asked: 0,
  unknown: 0,
  found: all(0),
  bright: all(1),
  prices: "sure",
  status: all(""),
  marks: lit(MARKS, []),
  notes: lit(NOTE_IDS, []),
};
const ONCE: Partial<Shot> = {
  byRule: true,
  band: 0,
  asked: 0,
  unknown: 0,
  marks: START.marks,
  notes: START.notes,
};
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const marks = (...on: Mark[]) => ({ marks: lit(MARKS, on) });
const extraWith = (columns: number) => ({ filled: some(FULL, { [EXTRA]: columns }) });
const secondWith = (columns: number) => ({ filled: some(FULL, { 2: columns }) });
const TWO_LOST = { filled: some(FULL, { 2: 0, 4: 0 }) };

const SHOTS = shotsFrom<Shot>(START, ONCE, [
  ["prices", {}],
  [
    "lost",
    {
      filled: some(FULL, { 2: 0, [EXTRA]: 0 }),
      status: some("", { 2: "broken" }),
      ...note("lost"),
    },
  ],
  ["enough", { ...extraWith(0), status: all(""), extra: 1, byRule: false, ...note("copies") }],

  ["bits", { bits: 1, ...note("bits") }],
  ["count", { counts: 1 }],
  ["odd", { band: 1 }],
  ["one", { band: 1, ...extraWith(1) }],
  ["even", { band: 2, ...extraWith(2) }],
  ["rest", extraWith(FULL)],
  ["all even", note("copy")],

  ["break", { ...secondWith(0), status: some("", { 2: "broken" }), ...note("works") }],
  ["ask", { band: 1, asked: 1, ...note("works") }],
  ["zero", { band: 1, ...secondWith(1), found: some(0, { 2: 1 }), ...note("even") }],
  ["next", { band: 2, ...secondWith(2), ...note("even") }],
  ["row", { ...secondWith(FULL), status: some("", { 2: "made again" }) }],
  ["back", note("repair")],
  [
    "extra breaks",
    {
      ...extraWith(0),
      found: all(0),
      status: some("", { [EXTRA]: "broken" }),
      ...note("any"),
    },
  ],
  [
    "extra back",
    {
      ...extraWith(FULL),
      found: some(0, { [EXTRA]: 1 }),
      status: some("", { [EXTRA]: "made again" }),
      ...note("any"),
    },
  ],
  ["parity", { found: all(0), status: all(""), ...note("name") }],

  ["price", { rows: { ...later, [EXTRA]: first[EXTRA] }, ...marks("changed") }],
  ["two odd", marks("changed")],
  ["follow", { rows: later, ...marks("changed", "follow") }],
  [
    "reads",
    {
      bright: some(0, { 3: 1, [EXTRA]: 1 }),
      status: some("not read", { 3: "used", [EXTRA]: "used" }),
      ...marks("changed", "follow"),
      ...note("reads"),
    },
  ],
  ["turns", note("turns")],

  ["two", { ...TWO_LOST, bright: all(1), status: some("", { 2: "broken", 4: "broken" }) }],
  ["pair", { filled: all(FULL), byRule: false, prices: "guess" }],
  ["other pair", { rows: { ...later, ...OTHER_PAIR } }],
  ["unknown", { ...TWO_LOST, unknown: 1, ...note("pairs") }],
  ["six", { unknown: 1, ...note("six") }],

  ["all work", { rows: later, filled: all(FULL), byRule: false, prices: "sure", status: all("") }],
  ["wrong", { rows: { ...later, 1: flipped(later[1], WRONG) }, ...marks("wrong") }],
  ["error", { band: WRONG }],
  ["which", { band: WRONG, ...marks("any"), ...note("column") }],
  ["shows itself", { band: WRONG, ...note("place") }],

  ["own", { rows: later, ...note("own") }],
]);

/** Some words, and how well they show. */
export interface Said {
  readonly words: string;
  readonly strength: number;
}
/** One bit of a disk: 0, 1, or on its way between them, and how much of it is there. */
export interface Cell {
  readonly value: number;
  readonly there: number;
}

/** The picture at a moment. */
export interface Moment {
  readonly cells: OfDisks<readonly Cell[]>;
  /** The number of 1s in each column. */
  readonly ones: readonly { readonly count: number; readonly strength: number }[];
  readonly prices: OfDisks<Said>;
  readonly status: OfDisks<Said>;
  readonly band: { readonly at: number; readonly strength: number };
  /** The numbers of a shot that can be between two values. */
  readonly now: Pick<
    Shot,
    "bits" | "extra" | "counts" | "asked" | "unknown" | "found" | "bright" | "marks" | "notes"
  >;
}

/** The words of the price of a disk. A row that is not complete has none, and the extra disk has none. */
export const priceIn = ({ prices, filled, rows }: Shot, disk: Disk): string => {
  if (filled[disk] < FULL || !isData(disk)) {
    return "";
  }
  const guess = prices === "guess" && disk in OTHER_PAIR;
  return `${rows[disk]}${guess ? "?" : ""}`;
};

const cellOf = (shot: Shot, disk: Disk, column: Column): Cell => ({
  value: bitOf(shot.rows[disk], column),
  there: column <= shot.filled[disk] ? 1 : 0,
});
const countOf = (shot: Shot, column: Column): number =>
  onesIn(
    DISKS.filter((disk) => cellOf(shot, disk, column).there === 1).map((disk) => shot.rows[disk]),
    column,
  );

/** In the time of one column, first the band comes, and then the bit. */
const BAND: readonly [number, number] = [0, 0.35];
const BIT: readonly [number, number] = [0.4, 0.95];

/** The columns that the rule fills between two shots: the first one, and how many. */
function fillOf(before: Shot, after: Shot): { readonly from: number; readonly count: number } {
  const disk = DISKS.find((one) => after.filled[one] > before.filled[one]);
  return disk === undefined || !after.byRule
    ? { from: 0, count: 0 }
    : { from: before.filled[disk] + 1, count: after.filled[disk] - before.filled[disk] };
}

/** How far a bit is on its way from one shot to the next one. */
function wayOf(before: Shot, after: Shot, disk: Disk, column: Column, k: number): number {
  const { from, count } = fillOf(before, after);
  const comes = after.filled[disk] > before.filled[disk];
  return comes && count > 0
    ? smooth(within(staggered(k, column - from, count), ...BIT))
    : comes
      ? smooth(within(k, 0.3, 1))
      : smooth(within(k, 0, 0.7));
}

function bandBetween(before: Shot, after: Shot, k: number): Moment["band"] {
  const { from, count } = fillOf(before, after);
  if (count > 0) {
    // The band goes from column to column, and stays while the bit comes.
    const step = Math.min(Math.floor(k * count), count - 1);
    const at = from + step;
    const came = smooth(within(k * count - step, ...BAND));
    const last = step > 0 ? at - 1 : before.band > 0 ? before.band : at;
    return {
      at: mix(last, at, came),
      strength:
        (before.band > 0 ? 1 : smooth(within(k * count, ...BAND))) *
        (after.band > 0 ? 1 : 1 - smooth(within(k, 1 - 0.25 / count, 1))),
    };
  }
  return {
    at:
      before.band === 0
        ? after.band
        : after.band === 0
          ? before.band
          : mix(before.band, after.band, smoother(k)),
    strength: mix(Math.sign(before.band), Math.sign(after.band), smoother(k)),
  };
}

/** Words that change: the old ones are away before the new ones come. */
function saidBetween(before: string, after: string, k: number, comes: number): Said {
  if (before === after) {
    return { words: after, strength: 1 };
  }
  return k < 0.5
    ? { words: before, strength: 1 - smooth(within(k, 0, 0.45)) }
    : { words: after, strength: smooth(within(k, comes, 1)) };
}

/** The words after a row that the rule fills come with its last bit. */
const LAST = 0.9;

function between(before: Shot, after: Shot, k: number): Moment {
  const comes = fillOf(before, after).count > 0 ? LAST : 0.55;
  const soft = smoother(k);
  const cells = forAll(DISKS, (disk) =>
    COLUMNS.map((column) => {
      const [old, now] = [cellOf(before, disk, column), cellOf(after, disk, column)];
      // A bit that comes has its value from the start.
      const from = old.there === 0 ? { ...old, value: now.value } : old;
      return mixAll(from, now, wayOf(before, after, disk, column, k));
    }),
  );
  return {
    cells,
    ones: COLUMNS.map((column) => {
      const [from, to] = [countOf(before, column), countOf(after, column)];
      const changes = DISKS.filter((disk) => {
        const [old, now] = [cellOf(before, disk, column), cellOf(after, disk, column)];
        return old.value !== now.value || old.there !== now.there;
      });
      const way = Math.max(0, ...changes.map((disk) => wayOf(before, after, disk, column, k)));
      const [count, strength] = numberNow({ from, to, k: way });
      return { count, strength };
    }),
    prices: forAll(DISKS, (disk) =>
      saidBetween(priceIn(before, disk), priceIn(after, disk), k, comes),
    ),
    status: forAll(DISKS, (disk) => saidBetween(before.status[disk], after.status[disk], k, comes)),
    band: bandBetween(before, after, k),
    now: {
      bits: mix(before.bits, after.bits, k),
      extra: mix(before.extra, after.extra, soft),
      counts: mix(before.counts, after.counts, soft),
      asked: mix(before.asked, after.asked, soft),
      unknown: mix(before.unknown, after.unknown, soft),
      found: forAll(DISKS, (disk) => foundBetween(before, after, disk, soft)),
      bright: mixAll(before.bright, after.bright, soft),
      marks: mixAll(before.marks, after.marks, soft),
      notes: mixAll(before.notes, after.notes, k),
    },
  };
}

/** A row that starts to come has its color from its first bit on. */
const foundBetween = (before: Shot, after: Shot, disk: Disk, k: number): number =>
  before.filled[disk] === 0 ? after.found[disk] : mix(before.found[disk], after.found[disk], k);

export const FILM = filmWith(SHOTS, between);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** The picture with the prices and the lost disks of the person. One lost row comes back, and more do not. */
export function ownMoment(prices: Prices, lost: readonly Disk[]): Moment {
  const [, last] = SHOTS.at(-1) ?? [];
  if (last === undefined) {
    throw new Error("The film has no shots.");
  }
  const back = lost.length === 1;
  const ofLost = <Value>(others: Value, own: Value): OfDisks<Value> =>
    forAll(DISKS, (disk) => (lost.includes(disk) ? own : others));
  const shot: Shot = {
    ...last,
    rows: rowsOf(prices),
    filled: ofLost(FULL, back ? FULL : 0),
    found: ofLost(0, back ? 1 : 0),
    status: ofLost<Status>("", "broken"),
    unknown: 1,
  };
  return between(shot, shot, 0);
}
