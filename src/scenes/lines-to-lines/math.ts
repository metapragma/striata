/**
 * A user of a module sees only the results of its operations, not its data. Two modules with different
 * data look equal to each user if we can join their states with lines, so that both start on a line, each
 * operation takes each line to a line, and both ends of each line give the same read.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `queue.ts` has the two
 * modules and the lines, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the
 * picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { BUTTONS, FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { firstOfOne, firstOfTwo, isJoined, LISTS, SPLITS } from "./math/queue";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type LinesParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: from which state does the wrong take break a line? 0: no answer. */
  readonly guess: number;
  /** The states of the two modules in the last step, as numbers in their lists. */
  readonly one: number;
  readonly two: number;
  /** The last button of the person, as its number in the row. 0: no button. */
  readonly last: number;
  /** 1: the module with two lists has the wrong take. */
  readonly wrong: number;
};

export interface LinesModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number | null;
  /** The states of the person are the ends of a line. */
  readonly joined: boolean;
  /** What both modules say, if the last button is "first". */
  readonly reads: readonly [one: string, two: string] | null;
}

/** The states of the module with two lists that the person can choose from. */
export const GUESSES = ["x|y", "|x", "|xy"] as const;

export const shotOf = FILM.numberOf;

export function model({ shot, guess, one, two, last, wrong }: LinesParams): LinesModel {
  const own = { one, two, last: BUTTONS[last - 1] ?? null, wrong: wrong === 1 };
  const moment: Moment = { shot: FILM.at(shot), own };
  const split = SPLITS[two] ?? { front: "", back: "" };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: guess === 0 ? null : guess,
    joined: isJoined(one, two),
    reads:
      own.last === "first"
        ? [firstOfOne(LISTS[one] ?? "") ?? "none", firstOfTwo(split) ?? "none"]
        : null,
  };
}
