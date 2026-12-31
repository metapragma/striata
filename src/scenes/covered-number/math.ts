/**
 * An addition in a type. The compiler does it before the program runs, so a number can be only a name: n. The
 * addition looks at one of its two numbers. If this one is n, the addition has to wait. Then the compiler does not
 * see that n + 0 is n, but both are the same for each n.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `sum.ts` has the addition,
 * `film.ts` the shots, `form.ts` the sizes of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { COVERS, draw } from "./math/draw";
import { FILM, type Moment, shotFor } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { fits, promisedOf, SIDES, type Sum, wordsOf } from "./math/sum";
import type { Tone } from "./math/tones";

export { MOST, OWN } from "./math/draw";
export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SumParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: 1: n, 2: 0, 3: the sum has to wait. 0: no answer. */
  readonly guess: number;
  /** The tiles of each length, in the last step. */
  readonly first: number;
  readonly second: number;
  /** Which length has the number n behind its tiles. 0: none, 1: the first one, 2: the second one. */
  readonly cover: number;
  /** The length that the addition looks at. 0: the first one, 1: the second one. */
  readonly looks: number;
};

const GUESSES = [null, "n", "zero", "waits"] as const;

export interface SumModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: (typeof GUESSES)[number];
  /** The sum of the person: its value in words, and if the compiler sees that both sides are the same. */
  readonly total: string;
  readonly fits: boolean;
}

export const shotOf = FILM.numberOf;

function ownOf({ first, second, cover, looks }: SumParams): Sum {
  const side = COVERS[cover] ?? null;
  return {
    first: { tiles: first, cover: side === "first" },
    second: { tiles: second, cover: side === "second" },
    looks: SIDES[looks] ?? "first",
  };
}

export function model(params: SumParams): SumModel {
  const own = ownOf(params);
  const { before, after, k } = FILM.at(params.shot);
  const set = (shot: Moment["before"]) => (shot.free ? shotFor(shot, own) : shot);
  const moment: Moment = { before: set(before), after: set(after), k };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: GUESSES[params.guess] ?? null,
    total: wordsOf(promisedOf(own), own.looks),
    fits: fits(own),
  };
}
