/**
 * An index can store the place of a row, or its id. If a page of the table is cut, some rows get a new
 * place, and each stored place of these rows is wrong. An id stays right, because only the tree by id
 * knows the places. The price: each look-up goes through this tree, too.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `table.ts` has the table
 * and its tree, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { changeAt } from "./math/table";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type PointerParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** The new row of the person: its place in the list of the new rows. */
  readonly news: number;
  /** The entry that the person looks up: its place in the index. */
  readonly name: number;
};

/** The answers to the question how many entries are wrong. */
export const ANSWERS = ["none", "1", "2", "4"] as const;
/** The choice of the person before the first click. In the film, the new row is the first one. */
export const START = { news: 0, name: 3 } as const;

export interface PointerModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly says: number | null;
  /** The number of the entries with a wrong page. */
  readonly wrong: number;
  /** True: the person has not changed anything. */
  readonly untouched: boolean;
}

export const shotOf = FILM.numberOf;

export function model({ shot, says, news, name }: PointerParams): PointerModel {
  const change = changeAt(news);
  const moment: Moment = { shot: FILM.at(shot), change, news, name };
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, moment, START);
    },
    get tall() {
      return draw(TALL, moment, START);
    },
    says: says > 0 ? says : null,
    wrong: change.wrong.length,
    untouched: news === START.news && name === START.name,
  };
}
