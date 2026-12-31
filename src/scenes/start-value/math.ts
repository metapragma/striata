/**
 * A semaphore counts. The waits that have passed are never more than the start value plus the posts.
 * So the start value says how far the waits may be ahead of the posts.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `counts.ts` has the
 * rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { type Calls, type Counts, endOf, FIRST, type Waiting, waitingAt } from "./math/counts";
import { draw } from "./math/draw";
import { FILM, shotFor } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type StartParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly value: number;
  /** In the last step: the loaves that Ada and Ben want until now, and the places at the start. */
  readonly ada: number;
  readonly ben: number;
  readonly places: number;
};

export interface StartModel extends Counts {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly value: number;
  /** True: a value of the last step is not as it was before the first click. */
  readonly tried: boolean;
  readonly places: number;
  readonly waits: Waiting;
}

export function model({ shot, value, ada, ben, places }: StartParams): StartModel {
  const calls: Calls = { ada, ben, places };
  const film = FILM.at(shot);
  // In the last step, the picture follows the clicks.
  const now = film.free === 1 ? shotFor(film, calls) : film;
  return {
    ...endOf(calls),
    drawing: draw(WIDE, now, calls),
    tall: draw(TALL, now, calls),
    value,
    places,
    tried: ada !== FIRST.ada || ben !== FIRST.ben || places !== FIRST.places,
    waits: waitingAt(calls),
  };
}
