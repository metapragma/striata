/**
 * A thread that waits for a lock can spin or sleep. To spin costs the CPU as long as the wait is.
 * To sleep always costs the same: one change to sleep, and one change to wake up. So a short wait
 * is a reason to spin, and a long one to sleep. If the thread with the lock needs this CPU, then to
 * spin makes the wait longer.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `run.ts` has the
 * rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { forAll } from "../../math/film";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { benOn, END, LIMITS, lostIn, WAYS, type Way } from "./math/run";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SpinParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The time now, in milliseconds. */
  readonly now: number;
  /** The time that Ada still needs the lock, in milliseconds. */
  readonly need: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly start: number;
};

export interface SpinModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly start: number;
  readonly need: number;
  /** The time that each way to wait loses in all. */
  readonly lost: Readonly<Record<Way, number>>;
}

export function model({ shot, now, need, start }: SpinParams): SpinModel {
  const moment: Moment = { shot: FILM.at(shot), now, need };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    start,
    need,
    // The same whole numbers as in the picture.
    lost: forAll(WAYS, (way) => Math.round(lostIn(benOn(need, LIMITS[way]), END))),
  };
}
