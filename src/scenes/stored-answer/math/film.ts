/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { EACH, LINES, READERS, tripsWith, turned, WISHES } from "./feed";

/** The reader who opens the feed in the film, and the writer of the new post. */
export const OPENS = 0;
export const POSTS = 1;
/** The line of the question: Cy writes often, and Fay reads one time. */
export const ASKED = 6;
/** The copies at the end of the film: each line has one, but not the line of the question. */
export const COPIES = turned(EACH, ASKED);

const readBy = (reader: number): readonly number[] =>
  LINES.filter((line) => WISHES[line]?.reader === reader);
const writtenBy = (writer: number): readonly number[] =>
  LINES.filter((line) => WISHES[line]?.writer === writer);

/** The short texts below the picture. */
export const NOTES = {
  start: "Each line: this reader wants the posts of this writer.",
  read: "One trip: the newest post comes over one line.",
  store: "The first copies need trips, too.",
  again: "The posts 3, 4 and 9 are there already.",
  new: "Until a copy changes, its reader sees post 4.",
  pushed: "Bo has three readers, and each copy needs post 5.",
  day: "Dee reads 8 times over 3 lines: 24 trips.",
  push: "Each post goes to its copies. 7 copies need space.",
  ask: "Cy posts 6 times a day. Fay reads one time.",
  said: "Without this copy: 20 − 6 + 1 = 15 trips a day.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The large numbers of the film, with their words. */
export const TOTALS = {
  read: [readBy(OPENS).length, "trips"],
  again: [0, "trips"],
  pushed: [writtenBy(POSTS).length, "trips"],
  day: [tripsWith(0), "trips a day"],
  push: [tripsWith(EACH), "trips a day"],
  said: [tripsWith(COPIES), "trips a day"],
} as const satisfies Record<string, readonly [number, string]>;
export type TotalId = keyof typeof TOTALS;
export const TOTAL_IDS = Object.keys(TOTALS) as readonly TotalId[];

type OfLines = Readonly<Record<number, number>>;
export interface Shot {
  /** The readers who open the feed now, by their number: they are bright. */
  readonly opens: OfLines;
  /** The lines with trips now. */
  readonly used: OfLines;
  /** Who pays for the trips of a line. 0: the read. 1: the write. */
  readonly pays: OfLines;
  /** How far the post of a line is on its way to the reader, and how much of it is there. */
  readonly came: OfLines;
  readonly kept: OfLines;
  /** The new post is there. */
  readonly fresh: number;
  /** How far the new post is on its way to its copies. */
  readonly renewed: number;
  /** From 0, one read or one write, to 1, all trips of one day. */
  readonly day: number;
  readonly totals: Readonly<Record<TotalId, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** The note about the choice of the person. */
  readonly tells: number;
  /** From 0, the picture of the film, to 1, the picture of the person. */
  readonly own: number;
}

const READS = READERS.map((_, reader) => reader);
const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const total = (id: TotalId): Partial<Shot> => ({ totals: lit(TOTAL_IDS, [id]) });
const used = (some: readonly number[]): Partial<Shot> => ({ used: lit(LINES, some) });
const all = (k: number): OfLines => forAll(LINES, () => k);
/** The line of the question is bright, and the others are weak. */
const onlyAsked = forAll(LINES, (line) => (line === ASKED ? 1 : 0.25));

const ONCE = {
  notes: lit(NOTE_IDS, []),
  totals: lit(TOTAL_IDS, []),
  opens: lit(READS, []),
} satisfies Partial<Shot>;
const START = {
  used: all(0),
  pays: all(0),
  came: all(0),
  kept: all(0),
  fresh: 0,
  renewed: 0,
  day: 0,
  tells: 0,
  own: 0,
  ...ONCE,
} as Shot;

/** All shots, in order. */
export const FILM = filmOf(
  shotsFrom(START, ONCE, [
    ["start", { ...note("start") }],
    [
      "read",
      {
        opens: lit(READS, [OPENS]),
        ...used(readBy(OPENS)),
        came: lit(LINES, readBy(OPENS)),
        kept: lit(LINES, readBy(OPENS)),
        ...total("read"),
        ...note("read"),
      },
    ],

    ["store", { ...used([]), came: all(1), kept: all(1), ...note("store") }],
    ["again", { opens: lit(READS, [OPENS]), ...total("again"), ...note("again") }],

    // Nobody sees this change of `pays`: the lines have no trip.
    ["new", { fresh: 1, pays: lit(LINES, writtenBy(POSTS)), ...note("new") }],
    [
      "pushed",
      {
        ...used(writtenBy(POSTS)),
        renewed: 1,
        ...total("pushed"),
        ...note("pushed"),
      },
    ],

    ["day", { used: all(1), pays: all(0), kept: all(0), day: 1, ...total("day"), ...note("day") }],
    ["push", { pays: all(1), kept: all(1), ...total("push"), ...note("push") }],

    ["ask", { used: onlyAsked, ...note("ask") }],
    [
      "said",
      {
        pays: lit(LINES, LINES.slice(0, ASKED)),
        kept: lit(LINES, LINES.slice(0, ASKED)),
        ...total("said"),
        ...note("said"),
      },
    ],

    ["back", { used: all(1), tells: 1, ...total("said") }],
    ["try", { own: 1, ...total("said") }],
  ]),
);
