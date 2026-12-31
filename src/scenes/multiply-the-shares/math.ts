/**
 * The guess of a row count. For two conditions with AND, many databases multiply their two shares. In a
 * square with one place for each row, the shares are the two sides of a field, so the guess is its area.
 * The rows that are really there are the dots in it. If two pilots swap their languages, both shares
 * stay, and the count in the field changes. So the shares cannot say how many rows there are.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `pilots.ts` has the
 * pilots and the swaps, `places.ts` where they stand in the square, `film.ts` the shots, `form.ts` the
 * places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, fieldOf, type Moment, rowsNow } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { guessOf, MOST_SWAPS } from "./math/pilots";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SharesParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly most: number;
  /** The field that the person looks at: the place in `FIELDS`, from 1 on. 0: not chosen. */
  readonly field: number;
  /** How many swaps the person has made. */
  readonly swaps: number;
};

/** The answers to the question how many pilots can match both conditions. */
export const ANSWERS = ["always 4", "0 to 20", "0 to 40"] as const;

export interface SharesModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly most: number | null;
  readonly guess: number;
  readonly rows: number;
  /** The swaps of the film after the first one. */
  readonly others: number;
  /** True: the person has not changed the picture of the last step. */
  readonly untouched: boolean;
}

export const shotOf = FILM.numberOf;

export function model({ shot, most, field, swaps }: SharesParams): SharesModel {
  const moment: Moment = { shot: FILM.at(shot), own: { field, swaps } };
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, moment);
    },
    get tall() {
      return draw(TALL, moment);
    },
    most: most > 0 ? most : null,
    guess: guessOf(fieldOf(moment)),
    rows: rowsNow(moment),
    others: MOST_SWAPS - 1,
    untouched: field === 0 && swaps === MOST_SWAPS,
  };
}
