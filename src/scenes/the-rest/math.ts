/**
 * A function that sets one field of a record, and three types for it. A type can name one field and give one
 * name to all the others. Then the function works for each record, and the output keeps the other fields.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `program.ts` has the records and
 * the three types, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM, FIRST_CALLS, FIRST_RULE, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { type Has, judge, RULES } from "./math/program";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type RestParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly guess: number;
  // The choices of the person in the last step.
  /** The number of the type in `RULES`. */
  readonly rule: number;
  /** 1: the record of this call has this field. */
  readonly firstId: number;
  readonly firstCity: number;
  readonly firstSize: number;
  readonly secondId: number;
  readonly secondCity: number;
  readonly secondSize: number;
};

export interface RestModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number;
  /** True: the person has changed nothing. */
  readonly isFirst: boolean;
  /** How many of the two calls are an error. */
  readonly errors: number;
  /** The type names only the `id`. */
  readonly isLoose: boolean;
}

export function model(params: RestParams): RestModel {
  const film = FILM.at(params.shot);
  const isFree = film.free === 1;
  const rule = RULES[params.rule] ?? FIRST_RULE;
  const calls: readonly [Has, Has] = [
    { id: params.firstId === 1, city: params.firstCity === 1, size: params.firstSize === 1 },
    { id: params.secondId === 1, city: params.secondCity === 1, size: params.secondSize === 1 },
  ];
  const moment: Moment = isFree
    ? { shot: tried(rule, calls), rule, calls }
    : { shot: film, rule: film.form.exact > 0 ? "exact" : FIRST_RULE, calls: FIRST_CALLS };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: params.guess,
    isFirst: rule === FIRST_RULE && JSON.stringify(calls) === JSON.stringify(FIRST_CALLS),
    errors: calls.filter((has) => judge(rule, has).clashes.length > 0).length,
    isLoose: rule === "loose",
  };
}
