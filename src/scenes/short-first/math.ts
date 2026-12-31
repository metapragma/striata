/**
 * Three jobs share one CPU, and one after the other gets it. The work is the same in each
 * order, but the length of the first job is in the waiting of all others. So a swap of a
 * long job with a shorter one behind it makes the average smaller, and short first is best.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `run.ts`
 * has the rules and the times, `film.ts` the shots, `form.ts` the places of the two forms,
 * and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, inWords, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  averageOf,
  END,
  orderAt,
  PLANS,
  type Row,
  RUN_IDS,
  rowsOf,
  SWAPS,
  swapHelps,
} from "./math/run";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type FirstParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The number of the run in `RUN_IDS`. */
  readonly run: number;
  /** The minute in the run. */
  readonly now: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly who: number;
  /** The last step: a place in `ORDERS`, and 1 if the jobs take turns. */
  readonly order: number;
  readonly turns: number;
};

export interface FirstModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly who: number;
  /** The last step. */
  readonly own: {
    readonly touched: boolean;
    readonly turns: boolean;
    /** The average in words. It says "about" if it is not a whole number of minutes. */
    readonly average: string;
    /** True if somewhere a longer job stands directly before a shorter one. */
    readonly swapHelps: boolean;
  };
}

/** The rows of each order on the way of the scene. */
const SWAP_ROWS = SWAPS.map((order) => rowsOf({ order, rule: "queue" }));

export function model({ shot, run, now, who, order, turns }: FirstParams): FirstModel {
  const film = FILM.at(shot);
  const own = { order: orderAt(order), turns: turns === 1 };
  const touched = order !== 0 || own.turns;
  const ownRows = rowsOf({ order: own.order, rule: own.turns ? "turns" : "queue" });
  const average = averageOf(ownRows);
  const still = (rows: readonly Row[]) => ({ before: rows, after: rows, swapped: 0 });
  const id = RUN_IDS[run] ?? "swaps";
  const rows = touched
    ? still(ownRows)
    : id === "swaps"
      ? {
          before: SWAP_ROWS[Math.floor(film.swap)] ?? ownRows,
          after: SWAP_ROWS[Math.ceil(film.swap)] ?? ownRows,
          swapped: film.swap - Math.floor(film.swap),
        }
      : still(rowsOf(PLANS[id]));
  const moment: Moment = { shot: film, ...rows, now: touched ? END : now, ...own };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    who,
    own: {
      touched,
      turns: own.turns,
      average: `${Number.isInteger(average) ? "" : "about "}${inWords(average)}`,
      swapHelps: swapHelps(own.order),
    },
  };
}
