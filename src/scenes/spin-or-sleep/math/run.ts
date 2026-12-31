/**
 * Ada has a lock, and Ben needs it, too. While Ben waits, Ben can spin: ask again and again, and
 * keep the CPU busy. Or Ben can sleep: then the CPU is free for another program, but the kernel
 * needs time to put Ben to sleep and to wake Ben up.
 *
 * All times are in milliseconds. With two CPUs, Ben asks for the lock at the time 0 for the first time.
 */
import { unit } from "../../../math/motion";

/** The time that the kernel needs for one change on a CPU. */
export const CHANGE = 2;
/** The price of a sleep: one change to sleep, and one change to wake up. */
export const PRICE = 2 * CHANGE;
/** The timer stops a program after this time. */
export const TURN = 10;
/** Ben keeps the lock for this time. */
const BEN_NEEDS = 2;
/** With one CPU: the time that Ada still needs when the timer stops Ada. */
const ADA_NEEDS = 2;
/** The picture goes from the start to the end. */
export const START = -2;
export const END = 16;
/** The shortest and the longest time of Ada in the last step. */
export const SHORTEST = 1;
export const LONGEST = 12;

/** The ways to wait: for how long Ben spins before Ben sleeps. */
export const WAYS = ["spin", "sleep", "both"] as const;
export type Way = (typeof WAYS)[number];
export const LIMITS: Readonly<Record<Way, number>> = {
  spin: Number.POSITIVE_INFINITY,
  sleep: 0,
  both: PRICE,
};

/** What happens on a CPU for some time. */
export interface Piece {
  /**
   * lock: this person has the lock and works. spins: Ben asks again and again. on: Ada works
   * without the lock. The kernel stops a person (timer), puts Ben to sleep, or wakes Ben up.
   */
  readonly does: "lock" | "spins" | "on" | "timer" | "sleep" | "wake" | "music";
  readonly who: "Ada" | "Ben" | "kernel" | "music";
  readonly from: number;
  readonly to: number;
}

type Next = readonly [who: Piece["who"], does: Piece["does"], to: number];

/** Pieces that follow each other, without the empty ones. Nothing shows after the end. */
function follow(start: number, all: readonly Next[]): readonly Piece[] {
  let from = start;
  return all
    .map(([who, does, to]): Piece => {
      const own = { who, does, from, to: Math.min(to, END) };
      from = Math.max(from, to);
      return own;
    })
    .filter((own) => own.to > own.from);
}

/** Ada has the lock on the first CPU, and needs it for some more time. */
export const adaOn = (need: number): readonly Piece[] => follow(START, [["Ada", "lock", need]]);

/**
 * The CPU of Ben, while Ada works on another CPU. `need`: the time that Ada still needs. Ben spins
 * until the limit and then sleeps. One millisecond more than the limit is enough for a full sleep.
 */
export function benOn(need: number, limit: number): readonly Piece[] {
  const spins = Math.min(need, limit);
  // In a change of `need`, the sleep comes in slowly after the limit.
  const change = CHANGE * (limit === 0 ? 1 : unit(need - limit));
  const asleep = spins + change;
  const called = Math.max(need, asleep);
  const awake = called + change;
  return follow(0, [
    ["Ben", "spins", spins],
    ["kernel", "sleep", asleep],
    ["music", "music", called],
    ["kernel", "wake", awake],
    ["Ben", "lock", awake + BEN_NEEDS],
  ]);
}

/** Only one CPU. At the time 0, the timer stops Ada, and the kernel gives the CPU to Ben. */
export function oneCpu(way: "spin" | "sleep"): readonly Piece[] {
  const start: readonly Next[] = [
    ["Ada", "lock", 0],
    ["kernel", "timer", CHANGE],
  ];
  if (way === "spin") {
    const stopped = CHANGE + TURN;
    return follow(START, [
      ...start,
      ["Ben", "spins", stopped],
      ["kernel", "timer", stopped + CHANGE],
      ["Ada", "lock", stopped + CHANGE + ADA_NEEDS],
    ]);
  }
  const again = CHANGE + CHANGE;
  return follow(START, [
    ...start,
    ["kernel", "sleep", again],
    ["Ada", "lock", again + ADA_NEEDS],
    ["Ada", "on", again + TURN],
    ["kernel", "timer", again + TURN + CHANGE],
  ]);
}

/** The time until now that the CPU of Ben lost: it spins, or the kernel makes a change. */
export const lostIn = (pieces: readonly Piece[], now: number): number =>
  pieces
    .filter(({ who, does }) => does === "spins" || who === "kernel")
    .reduce((sum, { from, to }) => sum + Math.max(0, Math.min(to, now) - from), 0);

/** The time at which Ada lets go of the lock. */
export const freeAt = (pieces: readonly Piece[]): number =>
  pieces.findLast(({ who, does }) => who === "Ada" && does === "lock")?.to ?? 0;
