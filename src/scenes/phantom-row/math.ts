/**
 * The phantom row. A person counts the rows in a range two times, and another person adds a row
 * between the two counts. Locks on the found rows do not stop it. If each lock reaches back to
 * the row before, and the next row after the range has a lock too, the new row must wait.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `shop.ts` has the
 * rows, the range and the locks, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, type Choice, draw } from "./math/draw";
import { FILM, type Question, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { type Day, dayOf, FOUND, LOCKS, OPEN, PRICES } from "./math/shop";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type ShopParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answers to the three questions: 1 is the first answer. 0: none. */
  readonly change: number;
  readonly still: number;
  readonly outside: number;
  /** The last step: 1 is the first of `PRICES`. 0: the person has not chosen. */
  readonly price: number;
  /** The last step: 1 is the first of `LOCKS`. 0: the person has not chosen. */
  readonly locks: number;
};

export interface ShopModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly story: {
    /** The first count of Ada, and the second one if Ben gets in. */
    readonly first: number;
    readonly second: number;
    /** The prices in the range without a wide lock: the lowest one and the highest one. */
    readonly open: readonly [number, number];
  };
  /** The words of the answers of the person. */
  readonly said: Readonly<Record<Question, string | null>>;
  /** The last step. */
  readonly own: { readonly touched: boolean; readonly day: Day };
}

/** The words of an answer. Null: the person has not answered. */
const answerTo = (question: Question, answer: number): string | null =>
  ANSWERS[question][answer - 1] ?? null;

const STORY = {
  first: FOUND.length,
  second: FOUND.length + 1,
  open: [Math.min(...OPEN), Math.max(...OPEN)],
} as const;

export function model({ shot, change, still, outside, price, locks }: ShopParams): ShopModel {
  const picked = { price: price > 0, locks: locks > 0 };
  const touched = picked.price || picked.locks;
  const day = dayOf(PRICES[price - 1] ?? 14, LOCKS[locks - 1] ?? "row");
  const choice: Choice = { day, picked };
  const now = touched ? tried(day) : FILM.at(shot);
  return {
    drawing: draw(WIDE, now, choice),
    tall: draw(TALL, now, choice),
    story: STORY,
    said: {
      change: answerTo("change", change),
      still: answerTo("still", still),
      outside: answerTo("outside", outside),
    },
    own: { touched, day },
  };
}
