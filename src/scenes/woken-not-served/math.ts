/**
 * Awake is not inside. A person who sleeps on a bench is woken when there is bread, but goes only to
 * the end of the line. Another person can go in first and take the bread, so the woken person must
 * look again. And if customers and bakers sleep on one bench, a call can wake the wrong one.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `bakery.ts` has the
 * rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { WAKES, type Wake } from "./math/bakery";
import { ANSWERS, draw } from "./math/draw";
import { FILM, type Question, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type BakeryParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answers to the two questions: 1 is the first answer. 0: none. */
  readonly gets: number;
  readonly needs: number;
  /** The last step: 1 is the first of `WAKES`. 0: the person has not chosen. */
  readonly wake: number;
};

export interface BakeryModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The words of the answers of the person. */
  readonly said: Readonly<Record<Question, string | null>>;
  /** The choice in the last step. Null: none. */
  readonly wake: Wake | null;
}

/** The words of an answer. Null: the person has not answered. */
const answerTo = (question: Question, answer: number): string | null =>
  ANSWERS[question][answer - 1] ?? null;

export function model({ shot, gets, needs, wake: chosen }: BakeryParams): BakeryModel {
  const wake = WAKES[chosen - 1] ?? null;
  const now = wake === null ? FILM.at(shot) : tried(wake);
  return {
    drawing: draw(WIDE, now, wake),
    tall: draw(TALL, now, wake),
    said: { gets: answerTo("gets", gets), needs: answerTo("needs", needs) },
    wake,
  };
}
