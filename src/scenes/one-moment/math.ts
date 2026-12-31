/**
 * A store that keeps old versions. Each finished change makes a new version, and a
 * reader gets from each row the last version that was finished when the reader started.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `store.ts` has the changes, the versions and the reads, `film.ts` the shots,
 * `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { clockAt } from "../../math/parts";
import { type Choice, draw } from "./math/draw";
import { dayFrom, filmAfter } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { BETWEEN, FIRST, getsOf, momentOf, READS, type Row } from "./math/store";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type MomentParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answers to the two questions: 1 is the first answer. 0: none. */
  readonly when: number;
  readonly which: number;
  /** When Ben starts in the last step. 0: the person has not chosen a time. */
  readonly start: number;
  /** 1: the store keeps old versions. 2: a new value replaces the old one. 0: the person has not chosen. */
  readonly store: number;
};

export interface MomentModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly old: number;
  readonly fresh: number;
  /** The times of the start and of the last read of Ben, and of the end of the work of Ada. */
  readonly starts: string;
  readonly reads: string;
  readonly ends: string;
  /** What Ben gets, without old versions and with them. */
  readonly mixed: readonly number[];
  readonly snapshot: readonly number[];
  readonly when: number;
  readonly which: number;
  /** The last step. */
  readonly own: {
    readonly touched: boolean;
    readonly kept: boolean;
    readonly start: string;
    /** The values were true together at some moment. */
    readonly together: boolean;
    /** The first minute after the start of Ben at which they were true together. */
    readonly moment: string;
  };
}

/** Ben starts at 9:02 in the last step until the person chooses another time. */
const OWN_START = 2;

const valuesOf = (kept: boolean): readonly number[] =>
  getsOf(READS, [BETWEEN], kept).map(({ value }) => value);
const [first, last] = [READS[0]?.at ?? 0, READS.at(-1)?.at ?? 0];
const oldOf = (row: Row): number => FIRST[row];
const FIXED = {
  old: oldOf("shop"),
  fresh: BETWEEN.writes[0]?.value ?? 0,
  starts: clockAt(first),
  reads: clockAt(last),
  ends: clockAt(BETWEEN.finish),
  mixed: valuesOf(false),
  snapshot: valuesOf(true),
};

export function model({ shot, when, which, start, store }: MomentParams): MomentModel {
  const choice: Choice = {
    start: start > 0 ? start : OWN_START,
    kept: store !== 2,
    picked: [...(start > 0 ? (["start"] as const) : []), ...(store > 0 ? (["kept"] as const) : [])],
  };
  const touched = choice.picked.length > 0;
  const moment = momentOf(choice.start, choice.kept);
  const now = touched ? dayFrom(choice.start, choice.kept) : filmAfter(when).at(shot);
  return {
    drawing: draw(WIDE, now, choice),
    tall: draw(TALL, now, choice),
    ...FIXED,
    when,
    which,
    own: {
      touched,
      kept: choice.kept,
      start: clockAt(choice.start),
      together: moment !== null,
      moment: moment === null ? "" : clockAt(moment),
    },
  };
}
