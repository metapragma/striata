/**
 * A window gives each row its own set of rows, and a value from this set. All rows stay. "Group by" gives
 * one row for each different set.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `tables.ts` has the rows,
 * `windows.ts` the rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the
 * picture.
 */
import type { Drawing } from "../../math/drawing";
import { type Choice, draw, ruleOf } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { FLIES } from "./math/tables";
import type { Tone } from "./math/tones";
import { RULE_IDS, setOf, worthOf } from "./math/windows";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type WindowParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** The rule of the person, and the row that the person looks at: their places in the lists. */
  readonly rule: number;
  readonly row: number;
};

/** The answers to the question about the first flight. */
export const ANSWERS = ["3", "7", "24"] as const;
/** The choice of the person before the first click: the last picture of the film. */
export const START: Choice = { rule: RULE_IDS.indexOf("longer"), row: 1 };

export interface WindowModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly says: number | null;
  /** What the value of the row is, the hours in its set, and the value. */
  readonly kind: "sum" | "rank";
  readonly hours: readonly number[];
  readonly value: number;
  /** True: the person has not changed anything. */
  readonly untouched: boolean;
}

export const shotOf = FILM.numberOf;

export function model({ shot, says, rule, row }: WindowParams): WindowModel {
  const [film, choice] = [FILM.at(shot), { rule, row }];
  const own = ruleOf(choice);
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, film, choice, START);
    },
    get tall() {
      return draw(TALL, film, choice, START);
    },
    says: says > 0 ? says : null,
    kind: own.value,
    hours: setOf(own, row).map((place) => FLIES[place]?.hours ?? 0),
    value: worthOf(own, row),
    untouched: rule === START.rule && row === START.row,
  };
}
