/**
 * A Bloom filter. Each name has three numbers, and each number fills the cell with this number. The
 * row of cells is so the sum of all names, and it does not know who filled a cell. If one cell of a
 * name is empty, the name is surely not in the list. If all three are full, other names can have
 * filled them, so the row can only say "perhaps".
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `names.ts` has the
 * names, their numbers and the row, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { FILM_NAMES, falseAlarms, listOf, NAMES } from "./math/names";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type FilterParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** The names that the person has in the list, as one number. */
  readonly list: number;
};

/** The answers to the question what the row tells about a name with three full cells. */
export const ANSWERS = ["yes", "no", "it cannot tell"] as const;

export interface FilterModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly says: number | null;
  /** How many names are not in the list of the person, and how many of these are false alarms. */
  readonly others: number;
  readonly alarms: number;
  /** True: the list is the same as at the end of the film. */
  readonly untouched: boolean;
}

export const shotOf = FILM.numberOf;

export function model({ shot, says, list }: FilterParams): FilterModel {
  const moment: Moment = { shot: FILM.at(shot), list };
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, moment);
    },
    get tall() {
      return draw(TALL, moment);
    },
    says: says > 0 ? says : null,
    others: NAMES.length - listOf(list).length,
    alarms: falseAlarms(list).length,
    untouched: list === FILM_NAMES,
  };
}
