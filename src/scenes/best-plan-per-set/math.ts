/**
 * Four tables can be joined in many orders. The best order for a set of tables joins the best orders of
 * two smaller sets, because the rows of a set are the same in each order. So the search keeps one
 * number for each set, and does not try each order.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `tables.ts` has the rows,
 * `search.ts` the search, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the
 * picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, LARGER, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { ALL, type Cards, searchIn } from "./math/search";
import { WEEKS } from "./math/tables";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SearchParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** The week of the person: its place in the list of the weeks. */
  readonly week: number;
  /** The card that the person looks into: its place in the list of the cards with cuts. */
  readonly card: number;
};

/** The answers to the question if a dearer order can still win. */
export const ANSWERS = ["yes", "no"] as const;
/** The choice of the person before the first click: the week of the film, and the card of all tables. */
export const START = { week: 0, card: LARGER.indexOf(ALL) } as const;

const SEARCHES: readonly Cards[] = WEEKS.map(searchIn);

export interface SearchModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly says: number | null;
  /** The set that the person looks at: its tables, and the fewest rows that its joins can make. */
  readonly set: string;
  readonly fewest: number;
  readonly isAll: boolean;
  /** True: the person has not changed anything. */
  readonly untouched: boolean;
}

export const shotOf = FILM.numberOf;

export function model({ shot, says, week, card }: SearchParams): SearchModel {
  const cards = SEARCHES[week] ?? (SEARCHES[0] as Cards);
  const moment: Moment = { shot: FILM.at(shot), cards, week, card };
  const set = LARGER[card] ?? ALL;
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, moment, START);
    },
    get tall() {
      return draw(TALL, moment, START);
    },
    says: says > 0 ? says : null,
    set,
    fewest: cards.get(set)?.fewest ?? 0,
    isAll: set === ALL,
    untouched: week === START.week && card === START.card,
  };
}
