/**
 * The processor keeps the last few rows of the table of pages in a short list. A sum that stays on a
 * page needs one look into the table for the page. A sum that changes among more pages than the list
 * has places needs one for each number.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `walk.ts` has the
 * numbers, the pages and the list. `film.ts` has the shots, `state.ts` a sum on its way, `form.ts`
 * the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { FILM, type Moment, note, RUNS } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";
import {
  DAYS,
  lookUpsOf,
  ORDERS,
  PLACES,
  pagesOf,
  type Run,
  readsOf,
  SIZES,
  sumOf,
  WEEKS,
} from "./math/walk";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type WalkParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1. 0: none. */
  readonly guess: number;
  /** The choice of the person: how many weeks the sum has. 0: none yet, here and in the next two. */
  readonly weeks: number;
  /** The place in `ORDERS`, and the place in `SIZES`, from 1. */
  readonly order: number;
  readonly size: number;
};

/** The sum of the person. */
export interface Result {
  readonly run: Run;
  readonly pages: number;
  readonly lookUps: number;
  /** True: the list has a place for each page. */
  readonly fits: boolean;
}

export interface WalkModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly weeks: number;
  /** How many numbers the film adds, and their sum. */
  readonly numbers: number;
  readonly sum: number;
  readonly places: number;
  /** The look-ups of the three sums of the film. */
  readonly lookUps: Readonly<Record<keyof typeof RUNS, number>>;
  readonly guess: string | null;
  /** null: the person has not clicked yet. */
  readonly result: Result | null;
}

const countOf = (run: Run): number => lookUpsOf(readsOf(run));
const FIXED = {
  weeks: WEEKS,
  numbers: WEEKS * DAYS.length,
  sum: sumOf(readsOf(RUNS.days)),
  places: PLACES,
  lookUps: {
    weeks: countOf(RUNS.weeks),
    days: countOf(RUNS.days),
    large: countOf(RUNS.large),
  },
} as const;

/** How many look-ups does the sum need, day by day? The last answer is right. */
export const ANSWERS: readonly string[] = [
  `${FIXED.lookUps.weeks} again`,
  "a few more",
  `${FIXED.lookUps.days}`,
];
/** The sum in the last step, before the person clicks. */
const START: Run = RUNS.days;

export const shotOf = FILM.numberOf;

/** The picture after a click of the person: this sum, when all its reads are done. */
function withPick(moment: Moment, run: Run): { readonly moment: Moment; readonly result: Result } {
  const pages = pagesOf(run);
  const fits = pages <= PLACES;
  const look = {
    ...moment.after.look,
    large: SIZES.indexOf(run.size),
    notes: note(run.order === "weeks" ? "try" : fits ? "fits" : "real"),
  };
  const shot = { look, run, at: run.weeks * DAYS.length, fast: false };
  return {
    moment: { look, before: shot, after: shot, k: 0 },
    result: { run, pages, fits, lookUps: countOf(run) },
  };
}

export function model({ shot, guess, weeks, order, size }: WalkParams): WalkModel {
  const film = FILM.at(shot);
  const chosen = film.after.look.own === 1 && Math.max(weeks, order, size) > 0;
  const own = chosen
    ? withPick(film, {
        weeks: weeks > 0 ? weeks : START.weeks,
        order: ORDERS[order - 1] ?? START.order,
        size: SIZES[size - 1] ?? START.size,
      })
    : null;
  const moment = own?.moment ?? film;
  return {
    drawing: draw(WIDE, moment, { weeks, order, size }),
    tall: draw(TALL, moment, { weeks, order, size }),
    ...FIXED,
    guess: guess > 0 ? (ANSWERS[guess - 1] ?? null) : null,
    result: own?.result ?? null,
  };
}
