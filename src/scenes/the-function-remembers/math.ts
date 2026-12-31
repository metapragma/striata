/**
 * A block has its own memory. A function that leaves the block can still have a pointer into this memory, and
 * the types of its input and output do not say it. An effect writes the memory into the type of the function,
 * so a check sees that the function must not leave.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `rules.ts` has the programs and
 * what they do, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, draw, OWN, ownOutcome } from "./math/draw";
import { FILM, LAST, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Outcome } from "./math/rules";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";
export { ANSWERS, OWN, shotOf };

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type FunctionParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: a place in `ANSWERS`, from 1 on. 0: none. */
  readonly guess: number;
  /** The last step: what leaves the block, and if the types have effects. */
  readonly value: number;
  readonly effects: number;
};

export interface FunctionModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly said: (typeof ANSWERS)[number] | null;
  /** The last step: what the check says, and what the uses give. */
  readonly own: Outcome;
}

export function model({ shot, guess, value, effects }: FunctionParams): FunctionModel {
  const own = { value, effects };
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
