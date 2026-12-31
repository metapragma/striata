/**
 * A function in a function, and what the compiler does with its type at each use. The unknown type that
 * belongs only to the inner function is copied for each use. The unknown type that the outer function also
 * has stays one type for all uses.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `program.ts` has the program
 * and the three rules, `film.ts` the shots, `form.ts` the places of the two forms, `code.ts` the rows of the
 * code, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, FIRST_RULE, type Moment } from "./math/draw";
import { FILM, FIRST_PROGRAM, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { judge, type Program, RULES, VALUES, type Verdict } from "./math/program";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type CopyParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly guess: number;
  // The choices of the person in the last step.
  /** The number of the rule in `RULES`. */
  readonly rule: number;
  /** The numbers of the two values in `VALUES`. */
  readonly first: number;
  readonly second: number;
  /** 1: `trim` takes the first result. */
  readonly trim: number;
};

export interface CopyModel extends Verdict {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number;
  /** True: the person has changed nothing. */
  readonly isFirst: boolean;
}

export function model({ shot, guess, rule, first, second, trim }: CopyParams): CopyModel {
  const film = FILM.at(shot);
  const isFree = film.free === 1;
  const ownRule = RULES[rule] ?? FIRST_RULE;
  const own: Program = {
    values: [VALUES[first] ?? VALUES[0], VALUES[second] ?? VALUES[1]],
    trim: trim === 1,
  };
  const moment: Moment = isFree
    ? { shot: tried(ownRule, own), rule: ownRule, program: own }
    : { shot: film, rule: FIRST_RULE, program: FIRST_PROGRAM };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess,
    ...judge(ownRule, own),
    isFirst:
      ownRule === FIRST_RULE &&
      !own.trim &&
      own.values.every((value, i) => value === FIRST_PROGRAM.values[i]),
  };
}
