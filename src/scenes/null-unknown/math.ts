/**
 * A test of a row has three possible answers: no, unknown, yes. They are three places in one line. A
 * comparison with an empty cell is unknown. "Not" changes the two sides, and the middle stays. The
 * answer of a query takes only the rows with a yes, so a row in the middle is missing in an answer
 * and in the opposite answer.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `pilots.ts` has the
 * rows and the tests, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the
 * picture.
 */
import { hasBit } from "../../math/bits";
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { CHEN, PILOTS } from "./math/pilots";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type NullParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** The question that the person looks at: 0, 1 or 2. */
  readonly asks: number;
  /** The pilots without hours, as one number. */
  readonly gone: number;
};

/** The answers to the question how many names are in the answer with an empty item in the list. */
export const ANSWERS = ["three", "two", "none"] as const;

export interface NullModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly says: number | null;
  /** How many names are in neither of the first two answers. */
  readonly lost: number;
  readonly pilots: number;
  /** True: the person has not changed anything. */
  readonly untouched: boolean;
}

export const shotOf = FILM.numberOf;

export function model({ shot, says, asks, gone }: NullParams): NullModel {
  const moment: Moment = { shot: FILM.at(shot), asks, gone };
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, moment);
    },
    get tall() {
      return draw(TALL, moment);
    },
    says: says > 0 ? says : null,
    lost: PILOTS.filter(({ bit }) => hasBit(gone, bit)).length,
    pilots: PILOTS.length,
    untouched: gone === CHEN && asks === 0,
  };
}
