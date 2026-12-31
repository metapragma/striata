/**
 * A lost update. Two people read one number, and each writes a new one made from the number
 * that was read. The last number has only the changes on its way back to the first number.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `stock.ts` has the sales, the numbers and the check, `film.ts` the shots, `form.ts` the
 * places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, type Choice, draw } from "./math/draw";
import { FILM, type Question, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  BOTH,
  endOf,
  FIRST,
  FIVE_EACH,
  historyOf,
  LATER,
  type Person,
  realAt,
  STARTS,
  tryAt,
  twoSales,
  wayBack,
} from "./math/stock";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type StockParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answers to the three questions: 1 is the first answer. 0: none. */
  readonly writes: number;
  readonly high: number;
  readonly again: number;
  /** The last step: the time at which Ben reads. 1 is the first of `STARTS`. 0: the person has not chosen. */
  readonly start: number;
  /** The last step. 1: no check, 2: a check in each write. 0: the person has not chosen. */
  readonly check: number;
};

export interface StockModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The numbers of the story. */
  readonly first: number;
  readonly ada: number;
  readonly lost: number;
  readonly later: number;
  readonly real: number;
  readonly sold: number;
  /** The day with ten sales: the right last number, and the highest one. */
  readonly empty: number;
  readonly worst: number;
  /** The words of the answers of the person. */
  readonly said: Readonly<Record<Question, string | null>>;
  /** The last step. */
  readonly own: {
    readonly touched: boolean;
    /** Each write has a check. */
    readonly checked: boolean;
    readonly end: number;
    /** The person whose change is not in the last number. */
    readonly lost: Person | null;
    /** The person whose first write is refused. */
    readonly refused: Person | null;
  };
}

/** The time at which Ben reads before the person chooses. It is the run of the first step. */
const USUAL = 3;

/** The person whose change is not in the last number. */
function lostIn(start: number, check: boolean): Person | null {
  const { versions } = historyOf(tryAt(start, check), check);
  const way = wayBack(versions);
  return versions.find((_, i) => !way.includes(i))?.by ?? null;
}

/** The person whose first write is refused. */
function refusedIn(start: number, check: boolean): Person | null {
  const { outcomes } = historyOf(twoSales(start), check);
  return outcomes.find(({ refused }) => refused)?.sale.person ?? null;
}

/** The words of an answer. Null: the person has not answered. */
const answerTo = (question: Question, answer: number): string | null =>
  ANSWERS[question][answer - 1] ?? null;

const real = realAt(historyOf(BOTH, false));
const STORY = {
  first: FIRST,
  ada: historyOf(BOTH, false).versions[1]?.value ?? FIRST,
  lost: endOf(BOTH, false),
  later: endOf(LATER, false),
  real,
  sold: FIRST - real,
  empty: realAt(historyOf(FIVE_EACH, false)),
  worst: endOf(FIVE_EACH, false),
};

export function model({ shot, writes, high, again, start, check }: StockParams): StockModel {
  const picked = { start: start > 0, check: check > 0 };
  const choice: Choice = { start: STARTS[start - 1] ?? USUAL, check: check === 2, picked };
  const touched = picked.start || picked.check;
  const now = touched ? tried(choice.start, choice.check) : FILM.at(shot);
  return {
    drawing: draw(WIDE, now, choice),
    tall: draw(TALL, now, choice),
    ...STORY,
    said: {
      writes: answerTo("writes", writes),
      high: answerTo("high", high),
      again: answerTo("again", again),
    },
    own: {
      touched,
      checked: choice.check,
      end: endOf(tryAt(choice.start, choice.check), choice.check),
      lost: lostIn(choice.start, choice.check),
      refused: refusedIn(choice.start, choice.check),
    },
  };
}
