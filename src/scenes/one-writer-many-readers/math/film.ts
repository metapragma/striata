/** The shots of the scene: how many columns are full, which numbers a copy has, the notes and the question. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { COLUMNS, FIRST_WRITE } from "./copies";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  cache: [
    "The number 5 lies in memory, and memory is slow.",
    "So each CPU has a cache, a small place for copies.",
  ],
  trip: ["A trip is a request to the memory or", "to the other caches, and the answer."],
  request: ["This is a trip, too: A asks the other", "caches to remove their copies."],
  hardware: ["The caches do this by themselves,", "but each trip takes time."],
  from: ["The 8 comes from the cache of A, because the", "memory did not have it yet."],
  lock: [
    "A and B both have the 8. If each one adds 1, both",
    "can write a 9, and the right number is 10.",
  ],
  piece: ["A cache copies whole pieces of memory.", "On many machines, a piece has 64 bytes."],
  both: ["One trip brings the piece,", "and removes it from the other cache."],
  name: [
    "It is called false sharing. In one test, two CPUs",
    "together were 4 to 7 times slower than one alone.",
  ],
  home: [
    "Do both count the same thing? Each one counts",
    "alone, and now and then somebody adds x and y.",
  ],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The state of the picture at a moment of rest. */
export interface Shot {
  /** How many steps are done. Each step has its own column. */
  readonly done: number;
  /** From 0 to 1, as all numbers below. 1: the first write, as if the other copies could stay. */
  readonly old: number;
  /** 1: the light is on these other copies, because the caption talks about them, and not on the writer. */
  readonly theirs: number;
  /** 1: the first write is not done yet. The other copies are gone, and the CPU still has the number before. */
  readonly early: number;
  /** 0: three CPUs and one number. 1: two CPUs, and a copy has the counters x and y. */
  readonly pair: number;
  /** 0: x and y lie in one piece of memory. 1: each one lies in its own piece. */
  readonly apart: number;
  /** 1: the number of trips is a question. */
  readonly unknown: number;
  /** 1: the number of trips is the answer. */
  readonly answer: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the answers to the question show. */
  readonly ask: number;
  /** 1: a person can click. */
  readonly free: number;
}

const START: Shot = {
  done: 0,
  old: 0,
  theirs: 0,
  early: 0,
  pair: 0,
  apart: 0,
  unknown: 0,
  answer: 0,
  notes: lit(NOTE_IDS, []),
  ask: 0,
  free: 0,
};
/** These parts are there for one shot only. */
const ONCE = {
  old: 0,
  theirs: 0,
  early: 0,
  unknown: 0,
  answer: 0,
  notes: START.notes,
  ask: 0,
  free: 0,
};
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });

export const FILM = filmOf(
  shotsFrom<Shot>(START, ONCE, [
    ["begin", note("cache")],
    ["A reads", { done: 1, ...note("trip") }],
    ["all read", { done: 3 }],
    ["B again", { done: 4 }],

    ["what if", { done: FIRST_WRITE + 1, old: 1 }],
    ["old copies", { old: 1, theirs: 1 }],
    ["others go", { early: 1, ...note("request") }],
    ["A writes", note("hardware")],
    ["A again", { done: 7 }],
    ["B returns", { done: 8, ...note("from") }],
    ["the rule", {}],
    ["locks", note("lock")],

    ["empty", { done: 0 }],
    ["two counters", { pair: 1 }],
    ["first x", { done: 1 }],
    ["one piece", note("piece")],
    ["in turns", {}],
    ["ask", { unknown: 1, ask: 1 }],
    ["turns", { done: COLUMNS, answer: 1, ...note("both") }],
    ["no variable", { answer: 1, ...note("name") }],
    ["apart", { apart: 1, ...note("home") }],

    ["empty again", { done: 0 }],
    ["one number", { pair: 0, apart: 0 }],
    // The same picture as before the first click, so nothing jumps.
    ["try", { done: 3, free: 1 }],
  ]),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
