/**
 * The order of joins. Inner joins of three tables give the same rows in each order, because a row of the
 * answer is one way through all three tables. But the rows of the first join, the middle, can be few or
 * many. Two tables without a shared column give all pairs.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `tables.ts` has the
 * tables and their joins, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the
 * picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  ALL_ROWS,
  answerOf,
  fewest,
  isPart,
  middleOf,
  nameOf,
  ORDERS,
  rowsLeft,
  sizesOf,
} from "./math/tables";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type OrderParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `GUESSES`, from 1 on. 0: none. */
  readonly guess: number;
  /** The rows that the person has taken away: one bit for each row. */
  readonly gone: number;
  /** The two tables that the person joins first: the place in `ORDERS`, from 1 on. 0: not chosen. */
  readonly order: number;
};

/** The answers to the question: another pair of tables, or no pair. The smallest middle is the first one. */
export const GUESSES = [nameOf(ORDERS[1]), nameOf(ORDERS[2]), "no, 9 is the smallest"] as const;

export interface OrderModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number | null;
  /** The rows in the middle for each order, and the rows of the answer. */
  readonly sizes: readonly number[];
  readonly answer: number;
  /** The rows of the first middle that are not in the answer. */
  readonly lost: number;
  /** What the person sees in the last step. */
  readonly own: {
    readonly untouched: boolean;
    readonly size: number;
    /** The pairs of tables with the smallest middle. */
    readonly best: readonly string[];
  };
}

export const shotOf = FILM.numberOf;

const SIZES = sizesOf(ALL_ROWS);
const WHOLE = answerOf(ORDERS[0], ALL_ROWS);
const ANSWER = WHOLE.length;
const LOST = middleOf(ORDERS[0], ALL_ROWS).filter(
  (row) => !WHOLE.some((whole) => isPart(row, whole)),
).length;

export function model({ shot, guess, gone, order }: OrderParams): OrderModel {
  const moment: Moment = { shot: FILM.at(shot), own: { gone, order } };
  const { size, orders } = fewest(sizesOf(rowsLeft(gone)));
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, moment);
    },
    get tall() {
      return draw(TALL, moment);
    },
    guess: guess > 0 ? guess : null,
    sizes: SIZES,
    answer: ANSWER,
    lost: LOST,
    own: {
      untouched: gone === 0,
      size,
      best: ORDERS.filter((_, i) => orders.includes(i)).map(nameOf),
    },
  };
}
