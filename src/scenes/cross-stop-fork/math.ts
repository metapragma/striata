/**
 * A line goes from each name to each place that takes it. The lines can cross, stop and fork. A type
 * system that forbids one of these moves promises how often a name is used, or in which order.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `moves.ts` has the
 * functions and the rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts`
 * the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, draw, type Own } from "./math/draw";
import { FILM, LAST, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { countOf, functionsOf, SIZES } from "./math/moves";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";
export { ANSWERS, shotOf };

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type MovesParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: a place in `ANSWERS`, from 1 on. 0: none. */
  readonly guess: number;
  /** The last step. 1: the move is allowed. */
  readonly cross: number;
  readonly stop: number;
  readonly fork: number;
  /** The number of places of the result. */
  readonly places: number;
};

export interface MovesModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly said: (typeof ANSWERS)[number] | null;
  /** The last step: how many functions there are, how many stay, and the number of their places. */
  readonly own: { readonly all: number; readonly left: number; readonly size: number };
}

export function model({ shot, guess, cross, stop, fork, places }: MovesParams): MovesModel {
  const own: Own = {
    allowed: { cross: cross > 0, stop: stop > 0, fork: fork > 0 },
    size: SIZES[places - 1] ?? 2,
  };
  const picture = FILM.at(shot);
  const isFree = shot === LAST;
  return {
    // A picture is made only when the page needs it.
    get drawing() {
      return draw(WIDE, picture, own, isFree);
    },
    get tall() {
      return draw(TALL, picture, own, isFree);
    },
    said: ANSWERS[guess - 1] ?? null,
    own: {
      all: functionsOf(own.size).length,
      left: countOf(own.allowed, own.size),
      size: own.size,
    },
  };
}
