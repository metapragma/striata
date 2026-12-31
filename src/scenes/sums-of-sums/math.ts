/**
 * The totals of separate parts give the total of all rows. After a row goes, a sum is right again with one
 * subtraction. A minimum that is lost needs the rows again.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `totals.ts` has the rows, the
 * machines and the totals, `squares.ts` the squares and their level, `film.ts` the shots, `form.ts` the places
 * of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { type Choice, draw, goneOf } from "./math/draw";
import { FILM, WALLS } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";
import {
  averageOf,
  averageOfAverages,
  FLIGHTS,
  HOURS,
  machinesOf,
  readAgain,
  together,
  totalsAt,
  without,
  wordsFor,
} from "./math/totals";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type TotalsParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** The walls of the person, as one number, and the flight that is gone: 0 for none, 1 for the first one. */
  readonly walls: number;
  readonly gone: number;
};

/** The answers to the question about the average. */
export const ANSWERS = ["4", "5", "8"] as const;
/** The choice of the person before the first click: the last picture of the film. */
export const START: Choice = { walls: WALLS, gone: 0 };

export interface TotalsModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly says: number | null;
  /** The sentence about the choice of the person has these parts. */
  readonly untouched: boolean;
  /** The hours of the flight that is gone, and the sum without it. */
  readonly gone: { readonly hours: number; readonly sum: number } | null;
  /** How many flights a machine must read again. */
  readonly again: number;
  /** One machine has no flight any more. */
  readonly hasEmpty: boolean;
  /** The average of the averages, and the right average. */
  readonly wrong: string;
  readonly right: string;
}

export const shotOf = FILM.numberOf;
const SUM = totalsAt(FLIGHTS).sum;

export function model({ shot, says, walls, gone }: TotalsParams): TotalsModel {
  const [film, choice] = [FILM.at(shot), { walls, gone }];
  const [place, machines] = [goneOf(choice), machinesOf(walls)];
  const parts = machines.map((flights) => totalsAt(without(flights, place)));
  const all = together(parts);
  const right = wordsFor(averageOf(all));
  const note =
    place === null
      ? `With any walls: sum ${all.sum}, count ${all.count}, shortest ${all.shortest}.`
      : `Sum and count: ${all.sum} / ${all.count} = ${right}.`;
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, film, choice, START, note);
    },
    get tall() {
      return draw(TALL, film, choice, START, note);
    },
    says: says > 0 ? says : null,
    untouched: walls === START.walls && place === null,
    gone: place === null ? null : { hours: HOURS[place] ?? 0, sum: SUM - (HOURS[place] ?? 0) },
    again: machines.flatMap((flights) => readAgain(flights, place)).length,
    hasEmpty: parts.some(({ count }) => count === 0),
    wrong: wordsFor(averageOfAverages(parts)),
    right,
  };
}
