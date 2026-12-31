/**
 * A lost wakeup. Ada looks for bread, and goes to sleep if there is none. Ben brings bread and
 * wakes who sleeps. If Ben comes between the look and the sleep, Ada sleeps for ever.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `visit.ts` has
 * what happens and when, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, type Choice, draw } from "./math/draw";
import { FILM, type Question, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";
import { BETWEEN, LOOK, REPAIRS, type Repair, SLEEP, STARTS } from "./math/visit";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type WakeParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answers to the three questions: 1 is the first answer. 0: none. */
  readonly early: number;
  readonly between: number;
  readonly unlock: number;
  /** The last step: the time at which Ben comes. 1 is the first of `STARTS`. 0: the person has not chosen. */
  readonly start: number;
  /** The last step: 1 is the first of `REPAIRS`. 0: the person has not chosen. */
  readonly repair: number;
};

export interface WakeModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The words of the answers of the person. */
  readonly said: Readonly<Record<Question, string | null>>;
  /** The last step. */
  readonly own: {
    readonly touched: boolean;
    readonly repair: Repair;
    /** Ben wants to come before the look, between the look and the sleep, or after the start of the sleep. */
    readonly when: "before" | "between" | "after";
  };
}

/** The words of an answer. Null: the person has not answered. */
const answerTo = (question: Question, answer: number): string | null =>
  ANSWERS[question][answer - 1] ?? null;

export function model({ shot, early, between, unlock, start, repair }: WakeParams): WakeModel {
  const picked = { start: start > 0, repair: repair > 0 };
  const touched = picked.start || picked.repair;
  const choice: Choice = {
    // Before a click, it is the day without a good end.
    wants: STARTS[start - 1] ?? BETWEEN,
    repair: REPAIRS[repair - 1] ?? "none",
    picked,
  };
  const { wants } = choice;
  const now = touched ? tried(wants, choice.repair) : FILM.at(shot);
  return {
    drawing: draw(WIDE, now, choice),
    tall: draw(TALL, now, choice),
    said: {
      early: answerTo("early", early),
      between: answerTo("between", between),
      unlock: answerTo("unlock", unlock),
    },
    own: {
      touched,
      repair: choice.repair,
      when: wants < LOOK ? "before" : wants < SLEEP ? "between" : "after",
    },
  };
}
