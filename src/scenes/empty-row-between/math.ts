/**
 * A left join has three stations. "On" makes the pairs, "left" adds each left row without a pair, with
 * empty cells, and "where" tests the rows. So a condition in "where" can take an empty row away again,
 * and a condition in "on" cannot.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `join.ts` has the tables
 * and the join, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { CONDITIONS, namesIn, PILOTS, PLACES, resultOf, rowsIn } from "./math/join";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type OuterParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** The place of the condition: 0 is "on", and 1 is "where". */
  readonly place: number;
  /** Which condition the person has. */
  readonly condition: number;
};

/** The answers to the question how many pilots are in the list with the condition in "on". */
export const ANSWERS = ["two", "three", "five"] as const;

export interface OuterModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly says: number | null;
  /** The answer of the person's query: its rows, and how many pilots are in it. */
  readonly rows: number;
  readonly names: number;
  readonly pilots: number;
  /** True: the person has not changed anything. */
  readonly untouched: boolean;
}

export const shotOf = FILM.numberOf;

export function model({ shot, says, place, condition }: OuterParams): OuterModel {
  const moment: Moment = { shot: FILM.at(shot), place, condition };
  const results = resultOf(CONDITIONS[condition] ?? null, PLACES[place] ?? "on");
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, moment);
    },
    get tall() {
      return draw(TALL, moment);
    },
    says: says > 0 ? says : null,
    rows: rowsIn(results),
    names: namesIn(results).length,
    pilots: PILOTS.length,
    untouched: place === 0 && condition === 0,
  };
}
