/** The shots of the scene: how far the two are, the notes and the question. */
import { filmWith, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, smoother, within } from "../../../math/motion";
import { type Calls, CELLS, endOf, FIRST, waitingAt } from "./counts";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  names: ["In POSIX, sem_post adds 1. sem_wait", "takes 1, or waits until it can."],
  below: ["In some versions, the number can go below 0.", "Then it says how many wait."],
  pairs: ["Ada: wait for a place, post a loaf.", "Ben: wait for a loaf, post a place."],
  order: ["So 0 makes an order:", "Ada first, and then Ben."],
  start: ["So many waits can pass", "before the first post."],
  rule: ["Here, the number is the start value,", "plus the posts, minus the waits that passed."],
  limit: ["This limits work at the same time,", "for example to 3 downloads."],
  owner: ["But a semaphore does not know who posts:", "one post too many lets two people in."],
  bakers: ["With two bakers, the shelf needs both:", "its two numbers, and a lock."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The state of the picture at a moment of rest. */
export interface Shot {
  /** How many cells the first one has done, and how many of them the second one, who is behind. */
  readonly ahead: number;
  readonly behind: number;
  /** The start value of the semaphore for the first one. The one for the second one starts at 0. */
  readonly start: number;
  /** From 0 to 1, as all numbers below. 1: the shelf shows, or the room. It has as many places as `start`. */
  readonly places: number;
  /** 1: this one must wait. */
  readonly aheadWaits: number;
  readonly behindWaits: number;
  /** 0: Ada bakes and Ben takes. 1: people go in and come out. */
  readonly room: number;
  /** 1: this one shows at the next cell. */
  readonly aheadThere: number;
  readonly behindThere: number;
  /** 1: the number of the semaphore shows. */
  readonly aheadCount: number;
  readonly behindCount: number;
  /** 1: the number is the start value, and it is the answer. */
  readonly aheadStart: number;
  readonly behindStart: number;
  /** 1: the start value is a question. */
  readonly unknown: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the answers to the question show. */
  readonly ask: number;
  /** 1: a person can click. */
  readonly free: number;
}

const START: Shot = {
  ahead: 0,
  behind: 0,
  start: CELLS,
  places: 0,
  aheadWaits: 0,
  behindWaits: 0,
  room: 0,
  aheadThere: 1,
  behindThere: 1,
  aheadCount: 0,
  behindCount: 0,
  aheadStart: 0,
  behindStart: 0,
  unknown: 0,
  notes: lit(NOTE_IDS, []),
  ask: 0,
  free: 0,
};
/** These parts are there for one shot only. */
const ONCE = {
  aheadWaits: 0,
  behindWaits: 0,
  aheadStart: 0,
  behindStart: 0,
  unknown: 0,
  notes: START.notes,
  ask: 0,
  free: 0,
};
/** The room is new: the names and the numbers of the bread are gone. */
const NOBODY = { aheadThere: 0, behindThere: 0, aheadCount: 0, behindCount: 0 };
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });

/** The picture for the calls of the last step. */
export function shotFor(shot: Shot, calls: Calls): Shot {
  const { baked, taken } = endOf(calls);
  const waits = waitingAt(calls);
  return {
    ...shot,
    ahead: baked,
    behind: taken,
    start: calls.places,
    aheadWaits: Number(waits.ada),
    behindWaits: Number(waits.ben),
  };
}

/**
 * The picture between two shots. If the row and the number of places change, one comes after the
 * other: a shelf first gets its places, and then the loaves, and it first loses its loaves, and then
 * the places. So there is never a loaf without a place, also on the way. And a number is a start
 * value only while it does not change.
 */
function between(before: Shot, after: Shot, k: number): Shot {
  const part = (from: number, to: number): number => smoother(within(k, from, to));
  const [places, others] =
    before.start === after.start || before.ahead === after.ahead
      ? [part(0, 1), part(0, 1)]
      : after.start > before.start
        ? [part(0.2, 0.55), part(0.55, 1)]
        : [part(0.4, 0.8), part(0, 0.4)];
  const mixed = mixAll(before, after, others);
  // The question becomes the answer at the same place, without another word between them.
  const isSteady = before.aheadStart === after.aheadStart || before.unknown === 1;
  return {
    ...mixed,
    start: mix(before.start, after.start, places),
    aheadStart: isSteady
      ? mixed.aheadStart
      : Math.max(before.aheadStart * (1 - part(0, 0.2)), after.aheadStart * part(0.8, 1)),
  };
}

export const FILM = filmWith(
  shotsFrom<Shot>(START, ONCE, [
    ["begin", {}],
    ["Ben waits", { behindWaits: 1, behindCount: 1 }],
    ["one baked", { ahead: 1 }],
    ["one taken", { behind: 1 }],
    ["two baked", { ahead: 2, behindThere: 0 }],
    ["two taken", { behind: 2, behindThere: 1 }],
    ["names", note("names")],
    ["below", note("below")],

    ["shelf", { start: 3, places: 1 }],
    ["second", { aheadCount: 1, ...note("pairs") }],
    ["full", { ahead: 5, aheadWaits: 1 }],
    ["one place", { behind: 3 }],
    ["full again", { ahead: 6 }],

    // Ada stops at the end of the shelf, but she does not wait: a wait would pass with the next post.
    ["three ahead", {}],
    ["Ben goes on", { behind: 6 }],
    ["zero ahead", { behindWaits: 1, ...note("order") }],
    ["the start", { behindWaits: 1, aheadStart: 1, behindStart: 1, ...note("start") }],
    ["rule", { behindWaits: 1, aheadStart: 1, behindStart: 1, ...note("rule") }],

    ["room", { room: 1, ahead: 0, behind: 0, start: 0, ...NOBODY }],
    ["only one", {}],
    ["calls", { aheadThere: 1, behindThere: 1 }],
    ["ask", { aheadCount: 1, unknown: 1, ask: 1 }],
    ["answer", { start: 1, aheadStart: 1, behindThere: 0 }],
    ["one in", { ahead: 1, aheadWaits: 1, behindThere: 1 }],
    ["one out", { behind: 1, behindThere: 0 }],
    ["next in", { ahead: 2, aheadWaits: 1, behindThere: 1 }],
    ["zero", { ahead: 0, behind: 0, start: 0, aheadWaits: 1, behindThere: 0 }],
    ["three", { ahead: 3, start: 3, aheadWaits: 1, behindThere: 1, ...note("limit") }],
    ["lock", { ahead: 0, start: 1, aheadStart: 1, behindThere: 0, ...note("owner") }],
    ["bakers", { aheadStart: 1, ...note("bakers") }],

    // The same picture as before the first click, so nothing jumps.
    ["try", { ...shotFor(START, FIRST), places: 1, aheadCount: 1, behindCount: 1, free: 1 }],
  ]),
  between,
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
