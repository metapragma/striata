/**
 * One empty list, and two uses of it that need two types. The type of the list can be copied for each use,
 * and then each use fits. But the list is not copied: a value goes in as an int and comes out as a text.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `program.ts` has the program
 * and the two rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, FIRST_RULE } from "./math/draw";
import { FILM, shownIn, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { FIRST_PROGRAM, judge, type Program, RULES, VALUES, type Verdict } from "./math/program";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type CellParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly guess: number;
  // The choices of the person in the last step.
  /** 1: line 1 is a function. */
  readonly function: number;
  /** The number of the value in `VALUES`. */
  readonly value: number;
  /** The number of the rule in `RULES`. */
  readonly rule: number;
};

export interface CellModel extends Verdict {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number;
  /** True: the person has changed nothing. */
  readonly isFirst: boolean;
}

export function model(params: CellParams): CellModel {
  const film = FILM.at(params.shot);
  const rule = RULES[params.rule] ?? FIRST_RULE;
  const program: Program = {
    ...FIRST_PROGRAM,
    isFunction: params.function === 1,
    value: VALUES[params.value] ?? FIRST_PROGRAM.value,
  };
  const moment =
    film.free === 1
      ? { shot: tried(rule, program), rule, program }
      : { shot: film, ...shownIn(film, FIRST_PROGRAM) };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: params.guess,
    ...judge(rule, program),
    isFirst:
      rule === FIRST_RULE &&
      program.isFunction === FIRST_PROGRAM.isFunction &&
      program.value === FIRST_PROGRAM.value,
  };
}
