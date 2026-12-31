/** The shots of the scene, and the notes at the bottom of the picture. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { WAYS, type Way } from "./run";

/** The short texts. In the tall form, each of them can have two lines. */
export const NOTES = {
  spin: ["To spin: ask for the lock", "again and again."],
  real: ["To sleep or wake takes 2 ms.", "Real kernels are faster."],
  later: ["Ben goes in 2 ms later,", "but the music got 8 ms."],
  stopped: ["The timer stops Ada,", "2 ms too early."],
  only: ["Only Ada can let go,", "and Ada needs this CPU for it."],
  same: ["The sleep costs time, too,", "but Ada can use the CPU."],
  price: ["4 ms: as much as", "to sleep and to wake up."],
  late: ["Ada lets go too late:", "Ben is falling asleep."],
  future: ["The best costs 4 ms,", "but it must know the future."],
  own: ["With only one CPU,", "do not spin."],
} as const;
type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** 1: only one CPU. 0: Ada works on another CPU. */
  readonly one: number;
  /** 1: the time that Ada needs is known before Ada lets go. */
  readonly known: number;
  /** 1: the row of this way to wait shows. */
  readonly rows: Readonly<Record<Way, number>>;
  /** 1: the row of the third way is below the two other ways. 0: it is alone, below Ada. */
  readonly below: number;
  /** 1: the pieces in the rows of Ben show. */
  readonly tried: number;
  /** 1: the piece of Ada shows. It is away while the time goes back. */
  readonly works: number;
  /** 1: the number at the end of each row shows. */
  readonly sums: number;
  /** 1: the smallest number is marked. */
  readonly best: number;
  /** 1: the answers to the question show. */
  readonly start: number;
  /** 1: the person can change the time of Ada. */
  readonly free: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const rows = (...shown: readonly Way[]) => ({ rows: lit(WAYS, shown) });
const START: Shot = {
  one: 0,
  known: 1,
  ...rows(),
  below: 0,
  tried: 1,
  works: 1,
  sums: 0,
  best: 0,
  start: 0,
  free: 0,
  notes: lit(NOTE_IDS, []),
};
const note = (shown: NoteId) => ({ notes: lit(NOTE_IDS, [shown]) });

export const FILM = filmOf(
  shotsFrom(START, { notes: START.notes }, [
    ["Ada works", {}],
    ["Ben comes", rows("spin")],
    ["Ben spins", note("spin")],
    ["Ben is in", {}],
    ["price of a spin", { sums: 1 }],

    ["clear", { tried: 0, works: 0, sums: 0 }],
    ["Ben sleeps", { tried: 1, works: 1, ...rows("spin", "sleep") }],
    ["price of a sleep", { sums: 1, ...note("real") }],
    ["spin wins", { best: 1 }],

    ["long wait", {}],
    ["clear again", { tried: 0, works: 0, sums: 0, best: 0 }],
    ["more time", { works: 1 }],
    ["ask", { start: 1 }],
    ["both run", { start: 0, tried: 1 }],
    ["sums", { sums: 1, best: 1 }],
    ["music", note("later")],
    ["ten lost", {}],

    ["away", { tried: 0, works: 0, sums: 0, best: 0, ...rows() }],
    ["one CPU", { one: 1, tried: 1, ...rows("spin") }],
    ["Ada has no CPU", note("stopped")],
    ["Ada cannot let go", note("only")],
    ["free late", {}],
    ["late number", { sums: 1 }],
    ["one CPU again", { tried: 0, sums: 0, ...rows("spin", "sleep") }],
    ["Ada goes on", { tried: 1, ...note("same") }],
    ["free soon", { sums: 1, best: 1 }],

    ["away again", { known: 0, tried: 0, sums: 0, best: 0, ...rows() }],
    ["who knows", { one: 0, works: 1 }],
    ["first spin", { tried: 1, ...rows("both"), ...note("price") }],
    ["then sleep", { known: 1, ...note("late") }],
    ["both prices", { sums: 1 }],
    ["short wait", {}],
    ["all three", { below: 1, ...rows("spin", "sleep", "both") }],
    ["at most two times", { best: 1, ...note("future") }],
    ["own", { free: 1, ...note("own") }],
  ]),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
