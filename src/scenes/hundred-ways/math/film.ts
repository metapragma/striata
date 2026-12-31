/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { DEVICES, timeFor, timeWords } from "../../../math/disk/time";
import { type Film, filmOf, lit } from "../../../math/film";
import { askedOn, type Page, wayTo } from "./tree";

/** The signs that fit on a page. A page with 99 signs has 100 parts. */
export const SIGNS = 99;
/** A tree with three full levels, a tree that needs one level more, and a tree with four full levels. */
export const FULL = 990_000;
export const MILLION = 1_000_000;
export const MOST = 99_000_000;

export const TENTHS = 10;
/** The tenth of the keys with the key of the film. */
export const TENTH = 3;
/** Where the key is in its tenth. */
const IN_TENTH = 0.0229;
/** A key in a tenth of all keys. Without rounding, 0.1 + 0.2 is a little more than 0.3. */
export const keyIn = (tenth: number, keys: number): number =>
  Math.floor(((tenth + IN_TENTH) * keys) / TENTHS + 1e-6);

export const wayIn = (tenth: number, keys: number, signs: number): readonly Page[] =>
  wayTo(keyIn(tenth, keys), keys, signs);

export const FULL_WAY = wayIn(TENTH, FULL, SIGNS);
export const MILLION_WAY = wayIn(TENTH, MILLION, SIGNS);
export const MOST_WAY = wayIn(TENTH, MOST, SIGNS);
/** The ways to the key while the table grows. */
export const WAYS: readonly (readonly Page[])[] = [FULL_WAY, MILLION_WAY, MOST_WAY];
/** All questions of the film. If each page has one sign, this is also the number of the pages. */
export const QUESTIONS = askedOn(FULL_WAY);

/** A number as people write it: 990,000. */
export const words = (n: number): string => n.toLocaleString("en-US");

const { disk } = DEVICES;
/** Each page is at another place, so each page costs a jump. */
export const timeOf = (pages: number): string =>
  timeWords(
    timeFor(
      Array.from({ length: pages }, () => 1),
      disk,
    ),
  );

/** The short texts below the picture. */
export const NOTES = {
  disk: `A fast magnetic disk: ${timeOf(1)} for each page.`,
  loose: "If the pages are not full, a search can need 4 pages.",
  half: "The second page is only half full now.",
  data: "The data itself can be on one page more.",
  slow: "Here, all pages come from the disk.",
  short: "For so many signs on a page, the keys must be short.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The places of the three pages on the way of the film. */
export const PLACES = ["first", "middle", "last"] as const;
export type PlaceOnWay = (typeof PLACES)[number];

export interface Shot {
  /** 1: the first row is large and alone. */
  readonly near: number;
  /** How many questions are asked. */
  readonly asked: number;
  /** 1: each question has a page around it. */
  readonly paged: number;
  /** 0: one question on a page. 1: all questions of a level are on one page. */
  readonly merged: number;
  /** 1: all questions of a page lie on each other, with all signs of the page. */
  readonly folded: number;
  /** 1: the search is at this page, and the scene talks about it. Then the other pages are quiet. */
  readonly at: Readonly<Record<PlaceOnWay, number>>;
  /** 1: the number of the keys stands at each page, and not only at the first one. */
  readonly numbers: number;
  /** 1: the number of the pages on each level is there. */
  readonly counts: number;
  /** 1: the pages above the keys have a frame, because the scene talks about them. */
  readonly framed: number;
  /** 1: these pages are in memory, so only one page comes from the disk. */
  readonly memory: number;
  /** The table that the picture shows: its place in `WAYS`. */
  readonly grown: number;
  /** 1: the number of the pages that are read. */
  readonly read: number;
  /** 1: the time for these pages. */
  readonly time: number;
  /** 1: the one key that is left has its name. */
  readonly found: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the search of the person. */
  readonly own: number;
}

const note = (shown: NoteId | null): Shot["notes"] => lit(NOTE_IDS, shown === null ? [] : [shown]);

const atPage = (place: PlaceOnWay | null): Shot["at"] => lit(PLACES, place === null ? [] : [place]);

const START: Shot = {
  near: 1,
  asked: 0,
  paged: 0,
  merged: 0,
  folded: 0,
  at: atPage(null),
  numbers: 0,
  counts: 0,
  framed: 0,
  memory: 0,
  grown: 0,
  read: 0,
  time: 0,
  found: 0,
  notes: note(null),
  own: 0,
};

function filmFrom(start: Shot, changes: readonly (readonly [string, Partial<Shot>])[]): Film<Shot> {
  let now = start;
  return filmOf(
    changes.map(([name, change]) => {
      now = { ...now, notes: note(null), ...change };
      return [name, now];
    }),
  );
}

/** The questions on the first pages of the way. */
const askedOnFirst = (pages: number): number => askedOn(FULL_WAY.slice(0, pages));

export const FILM = filmFrom(START, [
  ["keys", {}],
  // The sign of a question comes in the middle of its time, and then one half gets bright.
  ["sign", { asked: 0.65 }],
  ["half", { asked: 1 }],
  ["page", { near: 0, paged: 1, read: 1 }],
  ["four", { asked: 4 }],
  ["one", { asked: askedOnFirst(1) }],
  ["two", { asked: askedOnFirst(2) }],
  ["all", { asked: QUESTIONS, found: 1 }],
  ["time", { time: 1, notes: note("disk") }],

  ["merged", { merged: 1, notes: note("disk") }],
  ["numbers", { numbers: 1 }],
  ["folded", { folded: 1 }],
  ["first", { at: atPage("first") }],
  ["middle", { at: atPage("middle") }],
  ["last", { at: atPage("last") }],

  ["full", { at: atPage(null), notes: note("loose") }],
  ["million", { grown: 1, notes: note("half") }],
  ["most", { grown: 2 }],

  ["counts", { counts: 1 }],
  ["upper", { framed: 1 }],
  ["memory", { memory: 1 }],
  ["data", { notes: note("data") }],

  ["try", { own: 1, framed: 0, memory: 0, notes: note("slow") }],
]);
