/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { BLOCKS, LIST_IDS, LISTS, type ListId, type Setting, staysOf, USES } from "./buffer";

/** The lists, the rules and the sizes of the memory whose reads the film counts. */
export const COUNTED = {
  lru: { list: "loop", rule: "LRU", places: 5 },
  fits: { list: "loop", rule: "LRU", places: 6 },
  mru: { list: "loop", rule: "MRU", places: 5 },
  loses: { list: "favourites", rule: "MRU", places: 5 },
  keeps: { list: "favourites", rule: "LRU", places: 5 },
} as const satisfies Record<string, Setting>;
export type CountedId = keyof typeof COUNTED;
export const COUNTED_IDS = Object.keys(COUNTED) as readonly CountedId[];

/** The short texts below the picture. */
export const NOTES = {
  lines: "Each line is one block. Time goes to the right.",
  inner: "For example, the inner table of a join.",
  buffer: "A database calls these places its buffer.",
  lru: "LRU: the least recently used block goes.",
  next: "The line ends at the next use of the block.",
  steps: "For each block, bar and line together are 6 steps.",
  whole: "5 places are not better here than 1 place.",
  farthest: "Its next use is farther away than all others.",
  mru: "MRU: the most recently used block goes.",
  just: "Each time, the block used just now goes.",
  plan: "The database plans the loop, so it can choose MRU.",
  index: "Like the root of an index, which each search reads.",
  first: "Block 1 was used just now, at use 12.",
  second: "Block 4 was used just now, at use 16.",
  third: "LRU throws out block 3. Nobody needs it again.",
  future: "Out goes the block with the farthest next use.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export const WORD_IDS = ["disk", "memory"] as const;

export interface Shot {
  /** The line of each use: the number of its block. */
  readonly lines: readonly number[];
  /** 1: the uses have the numbers of this list. */
  readonly lists: Readonly<Record<ListId, number>>;
  /** For each use, how many uses long its block stays in the memory. */
  readonly stays: readonly number[];
  /** How many uses are done. */
  readonly now: number;
  /** The use that the upright band is on, and how well the band shows. */
  readonly band: number;
  readonly bandShows: number;
  /** For how many blocks the memory has a place. */
  readonly places: number;
  /** 1: the number of the reads is the one of this setting. */
  readonly counted: Readonly<Record<CountedId, number>>;
  /** 1: the scene talks about this block, and the others are quiet. */
  readonly focus: Readonly<Record<number, number>>;
  /** 1: a line goes from the band to the next use of each block. */
  readonly ahead: number;
  /** 1: these words are at the first use. */
  readonly words: Readonly<Record<(typeof WORD_IDS)[number], number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the list, the rule and the memory of the person. */
  readonly own: number;
}

const listIs = (list: ListId): Partial<Shot> => ({
  lines: LISTS[list],
  lists: lit(LIST_IDS, [list]),
});
const counts = (id: CountedId): Partial<Shot> => ({
  counted: lit(COUNTED_IDS, [id]),
  stays: staysOf(COUNTED[id]),
  places: COUNTED[id].places,
});
const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const words = (id: (typeof WORD_IDS)[number]): Partial<Shot> => ({ words: lit(WORD_IDS, [id]) });
const focus = (...blocks: readonly number[]): Partial<Shot> => ({ focus: lit(BLOCKS, blocks) });
/** The band is on the last use that is done. */
const done = (now: number): Partial<Shot> => ({ now, band: now, bandShows: 1 });
/** All uses are done, and the band goes. */
const all: Partial<Shot> = { now: USES, band: USES, bandShows: 0 };
/** Use 6 needs a place, and the memory is still full. */
const waits: Partial<Shot> = { now: 5, band: 6, bandShows: 1 };

const START: Shot = {
  lines: LISTS.loop,
  lists: lit(LIST_IDS, ["loop"]),
  stays: staysOf(COUNTED.lru),
  now: 0,
  band: 1,
  bandShows: 0,
  places: COUNTED.lru.places,
  counted: lit(COUNTED_IDS, ["lru"]),
  focus: lit(BLOCKS, []),
  ahead: 0,
  words: lit(WORD_IDS, []),
  notes: lit(NOTE_IDS, []),
  own: 0,
};

/** The memory gets more places, and the rule stays LRU. */
const placesIs = (places: number): Partial<Shot> => ({
  places,
  stays: staysOf({ list: "loop", rule: "LRU", places }),
});

const once: Partial<Shot> = {
  notes: START.notes,
  words: START.words,
  focus: forAll(BLOCKS, () => 0),
  ahead: 0,
};

/** The scene goes to the first shot of a step in a very short time, so a button of a step bandShows its picture. */
export const FILM = filmOf(
  shotsFrom(START, once, [
    ["uses", note("lines")],
    ["first", { ...done(1), ...words("disk"), ...note("inner") }],
    ["five", { ...done(5), ...words("memory") }],
    ["full", note("buffer")],

    ["sixth", waits],
    ["oldest", { ...focus(1), ...note("lru") }],
    ["gone", done(6)],
    ["round", done(12)],
    ["all", all],

    ["back", waits],
    ["longest", focus(1)],
    ["next", { ...focus(1), ahead: 1, ...note("next") }],
    ["steps", { ahead: 1, ...note("steps") }],

    ["1 place", { ...all, ...placesIs(1) }],
    ["2 places", placesIs(2)],
    ["3 places", placesIs(3)],
    ["4 places", placesIs(4)],
    ["5 places", placesIs(5)],
    ["6 places", counts("fits")],
    ["whole", note("whole")],

    // At use 6, the pictures of LRU and MRU are still the same.
    ["again", { ...waits, ...counts("mru") }],
    ["needed", { ...focus(5), ahead: 1, ...note("farthest") }],
    ["last used", { ...focus(5), ahead: 1, ...note("mru") }],
    ["mru round", { ...done(12), ...note("just") }],
    ["mru", { ...all, ...note("just") }],
    ["plan", note("plan")],

    ["clear", { ...done(0), band: 1, bandShows: 0 }],
    ["other list", { ...listIs("favourites"), ...counts("loses") }],
    ["favourites", { ...focus(1, 4), ...note("index") }],
    ["loses round", done(12)],
    ["first out", { ...done(13), ...focus(1), ...note("first") }],
    ["second out", { ...done(17), ...focus(4), ...note("second") }],
    ["loses", all],
    ["keeps", { ...counts("keeps"), ...note("third") }],
    ["neither", {}],
    ["future", note("future")],

    ["try", { own: 1 }],
  ]),
);
