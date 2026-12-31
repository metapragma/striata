/**
 * A function that does not know the type of its values cannot look at them. If it returns, each of
 * its results is one of its inputs. So a wire from each result back to an input says all that the
 * function does, for all values.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `wires.ts` has the
 * functions, `film.ts` the shots, `form.ts` the sizes of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";
import { CHOICES, type Input, type Pair, resultsOf, VALUES } from "./math/wires";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type WiresParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: 1: 9 and 9, 2: 3 and 3, 3: nobody can know it. 0: no answer. */
  readonly guess: number;
  /** The input of the upper result and of the lower result, in the last step. */
  readonly upper: number;
  readonly lower: number;
  /** The values in the last step: a place in the list of choices. */
  readonly values: number;
};

export interface WiresModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: "larger" | "second" | "unknown" | null;
  /** The values and the results in the last step. */
  readonly values: Pair<string>;
  readonly results: Pair<string>;
}

const GUESSES = [null, "larger", "second", "unknown"] as const;
const inputOf = (value: number): Input => (value === 0 ? 0 : 1);

export const shotOf = FILM.numberOf;

export function model(params: WiresParams): WiresModel {
  const own = {
    wires: [inputOf(params.upper), inputOf(params.lower)],
    values: CHOICES[params.values] ?? CHOICES[0],
  } as const;
  const moment: Moment = { shot: FILM.at(params.shot), own };
  const values = VALUES[own.values];
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: GUESSES[params.guess] ?? null,
    values,
    results: resultsOf(own.wires, values),
  };
}
