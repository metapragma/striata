/**
 * A module has a type and a value. A function makes a new module from a module. The type of the new module depends
 * on the type that goes in, and never on the value. So the function has two halves, and a compiler can use the
 * upper half alone, before the program runs.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `modules.ts` has the modules and the
 * functions, `film.ts` the shots, `form.ts` the sizes of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, FILE } from "./math/draw";
import { FILM, type Moment, type Own, shotFor } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  FUNCTIONS,
  type FunctionNumber,
  type Known,
  MODULES,
  type ModuleNumber,
  type Values,
} from "./math/modules";
import type { Tone } from "./math/tones";

export { FILE } from "./math/draw";
export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type ModulesParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: 1: text[], 2: int[], 3: not known yet. 0: no answer. */
  readonly guess: number;
  /** The module that goes in, in the last step. 0: int, 1: text, `FILE`: the file picks it. */
  readonly module: number;
  /** Which of its two values each module has, in the last step. */
  readonly int: number;
  readonly text: number;
  readonly fn: number;
};

const GUESSES = [null, "text", "int", "open"] as const;

export interface ModulesModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: (typeof GUESSES)[number];
  /** What the person has selected, and what is known before the run. */
  readonly picks: "file" | "code";
  readonly fn: string;
  readonly type: Known;
}

export const shotOf = FILM.numberOf;

const ownOf = ({ module, int, text, fn }: ModulesParams): Own => ({
  module: module === FILE ? null : (module as ModuleNumber),
  values: [int, text] as unknown as Values,
  fn: fn as FunctionNumber,
});

export function model(params: ModulesParams): ModulesModel {
  const own = ownOf(params);
  const { before, after, k } = FILM.at(params.shot);
  const set = (shot: Moment["before"]) => (shot.free ? shotFor(shot, own) : shot);
  const moment: Moment = { before: set(before), after: set(after), k };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: GUESSES[params.guess] ?? null,
    picks: own.module === null ? "file" : "code",
    fn: FUNCTIONS[own.fn].name,
    type: FUNCTIONS[own.fn].type(own.module === null ? null : MODULES[own.module].type),
  };
}
