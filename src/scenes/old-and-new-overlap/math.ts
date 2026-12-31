/**
 * In a loop, the new state is made from the old one, so for a moment both are needed. Then only the new one is.
 * Two blocks nest or are separate. So if each round makes its box in a block, no old box can go before the end
 * of the loop. Two repairs: free each box after its last read, or copy the new state into the old box.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `lives.ts` has the boxes and
 * their times, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, draw, OWN, ownOutcome } from "./math/draw";
import { FILM, LAST, ROUNDS, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";
export { ANSWERS, OWN, ROUNDS, shotOf };

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type LoopParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: a place in `ANSWERS`, from 1 on. 0: none. */
  readonly guess: number;
  /** The last step: the number of rounds, and the way: a place in `WAYS`. */
  readonly rounds: number;
  readonly way: number;
};

export interface LoopModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly said: (typeof ANSWERS)[number] | null;
  /** The last step: the most boxes at one moment, and the copies. */
  readonly own: ReturnType<typeof ownOutcome>;
}

export function model({ shot, guess, rounds, way }: LoopParams): LoopModel {
  const own = { rounds, way };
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
    own: ownOutcome(own),
  };
}
