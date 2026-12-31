/**
 * Many readers can share a lock, but a writer must be alone. If new readers may pass a writer who
 * waits, their visits overlap, and the writer finds no gap. If nobody may pass, the gap comes, and
 * the readers behind the writer pay for it.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `visits.ts` has the
 * rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";
import { END, READERS, visitsOf, WRITER, waitedAt } from "./math/visits";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type QueueParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The time now, in minutes. */
  readonly now: number;
  /** 0: readers may pass a writer who waits. 1: nobody passes. */
  readonly rule: number;
  /** 1: this reader reads for a long time. */
  readonly ben: number;
  readonly cid: number;
  readonly dan: number;
  readonly eve: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly start: number;
};

export interface QueueModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly start: number;
  /** True: the person has changed a value of the last step. */
  readonly tried: boolean;
  /** The minutes that Ada waits in all, and the minutes of all readers together. */
  readonly waits: { readonly writer: number; readonly readers: number };
}

export function model({ shot, now, rule, ben, cid, dan, eve, start }: QueueParams): QueueModel {
  const longs = { Ben: ben === 1, Cid: cid === 1, Dan: dan === 1, Eve: eve === 1 };
  const inLine = rule === 1;
  const moment: Moment = { shot: FILM.at(shot), now, longs, inLine };
  const visits = visitsOf(longs, inLine);
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    start,
    tried: !(inLine && longs.Ben) || longs.Cid || longs.Dan || longs.Eve,
    waits: {
      writer: waitedAt(visits[WRITER], END),
      readers: READERS.reduce((sum, reader) => sum + waitedAt(visits[reader], END), 0),
    },
  };
}
