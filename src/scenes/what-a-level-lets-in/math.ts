/**
 * What an isolation level lets in. Ada looks two times at the prices of a shop, and Ben changes three
 * things in between. A wall stands between the shop and the second look. The level is the height of
 * the wall: each weaker level makes it lower by one row, and one more kind of change gets in.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `levels.ts` has the
 * rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, draw } from "./math/draw";
import { type Choice, FILM, FIRST, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { LEVELS, RULES } from "./math/levels";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type LevelParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first of `ANSWERS`. 0: none. */
  readonly guess: number;
  /** The last step: 1 is the first of `LEVELS`. 0: the person has not chosen. */
  readonly level: number;
  /** The last step: 1 is the first of `RULES`. 0: the person has not chosen. */
  readonly rules: number;
};

export interface LevelModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The answer of the person. Null: none. */
  readonly said: (typeof ANSWERS)[number] | null;
  /** The choice in the last step. Null: the person has not clicked yet. */
  readonly choice: Choice | null;
}

export function model({ shot, guess, level, rules }: LevelParams): LevelModel {
  const [ownLevel, ownRules] = [LEVELS[level - 1], RULES[rules - 1]];
  const picked: Partial<Choice> = {
    ...(ownLevel === undefined ? {} : { level: ownLevel }),
    ...(ownRules === undefined ? {} : { rules: ownRules }),
  };
  const choice = ownLevel === undefined && ownRules === undefined ? null : { ...FIRST, ...picked };
  const last = choice === null ? null : tried(choice);
  const now = last === null ? FILM.at(shot) : { before: last, after: last, k: 0 };
  return {
    drawing: draw(WIDE, now, picked),
    tall: draw(TALL, now, picked),
    said: ANSWERS[guess - 1] ?? null,
    choice,
  };
}
