/**
 * One fact has five copies. A write is finished on three of them, and a reader asks
 * three. Two groups of three do not fit beside each other in five, so the reader
 * always meets the new value. A number on each copy says which value is the newest.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `copies.ts` has the copies and the rule for two groups, `film.ts` the shots,
 * `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { COPIES, type Copy, canMiss, majorityOf, VALUES, WRITE_ORDER } from "./math/copies";
import { type CopyArea, draw } from "./math/draw";
import { FILM, readBy, shotOf, written } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type MeetParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: can a reader get only the old value? 1: yes, 2: no. 0: none. */
  readonly onlyOld: number;
  /** The last step: so many copies have the new value. */
  readonly write: number;
  /** 1: the person reads this copy. The first one is at the left. */
  readonly read1: number;
  readonly read2: number;
  readonly read3: number;
  readonly read4: number;
  readonly read5: number;
};

/** The numbers and the names for the captions. */
export interface MeetModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly copies: number;
  readonly majority: number;
  /** One copy less than a majority. */
  readonly tooFew: number;
  readonly old: string;
  readonly new: string;
  readonly next: string;
  /** The number of the value before the last write, and the number of the last write. */
  readonly largest: number;
  readonly following: number;
  readonly onlyOld: "none" | "yes" | "no";
  /** What the person reads now. */
  readonly own: {
    readonly written: number;
    readonly read: number;
    /** True: some groups of these sizes do not meet. */
    readonly canMiss: boolean;
  };
}

const MAJORITY = majorityOf(COPIES.length);
const FREE = shotOf("free");
const READ_KEYS = ["read1", "read2", "read3", "read4", "read5"] as const;

/** The machines of the last step from the left, each with the parameter that reads it. */
const PICKS = READ_KEYS.map((key, place) => ({ key, copy: WRITE_ORDER[place] ?? 0 }));

/** The click areas: one for each copy. */
const areasFor = (read: readonly Copy[]): readonly CopyArea[] =>
  PICKS.map(({ key, copy }, place) => ({
    copy,
    key,
    label: `Read copy ${place + 1}`,
    pressed: read.includes(copy),
    tabStop: true,
    set: { [key]: 1 },
  }));

export function model(params: MeetParams): MeetModel {
  const { shot, onlyOld, write } = params;
  const isFree = shot === FREE;
  const read = isFree ? PICKS.filter(({ key }) => params[key] === 1).map(({ copy }) => copy) : [];
  const state = written(write);
  const now = isFree ? readBy(state, read) : FILM.at(shot);
  const own = isFree
    ? {
        sum: read.length > 0 ? { written: write, read: read.length, copies: COPIES.length } : null,
        areas: areasFor(read),
      }
    : null;
  return {
    drawing: draw(WIDE, now, own),
    tall: draw(TALL, now, own),
    copies: COPIES.length,
    majority: MAJORITY,
    tooFew: MAJORITY - 1,
    old: VALUES[0].base,
    new: VALUES[1].base,
    next: VALUES[2].base,
    largest: VALUES[1].version,
    following: VALUES[2].version,
    onlyOld: onlyOld === 0 ? "none" : onlyOld === 1 ? "yes" : "no",
    own: {
      written: write,
      read: read.length,
      canMiss: canMiss(COPIES.length, write, read.length),
    },
  };
}
