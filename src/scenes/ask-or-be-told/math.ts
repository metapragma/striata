/**
 * A copy is old from a change until news of it arrives. A question ends the old time of all earlier
 * changes, and a call ends the old time of its own change only. So a call makes the time short, and
 * a question gives it a limit.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `hour.ts` has the rules,
 * `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { FILM, FIRST, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { changeOf, clock, endOf, PERIODS, type Ways } from "./math/hour";
import type { Tone } from "./math/tones";

export { FIRST } from "./math/film";
export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type HoursParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly value: number;
  // The choices of the person in the last step.
  /** The place of the time between two questions in `PERIODS`. */
  readonly every: number;
  /** 1: the airline calls after a change. */
  readonly calls: number;
  /** The row that loses its call: 1 is the first row. 0: none. */
  readonly lost: number;
};

export interface HoursModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly value: number;
  /** What the last step shows. */
  readonly ways: Ways;
  /** True: the choices are those of the first moment. */
  readonly isFirst: boolean;
  /** The time of the change in the row without a call, and the end of the old copy there. Null: no such row, or no end. */
  readonly lostAt: string | null;
  readonly until: string | null;
}

export function model({ shot, value, every, calls, lost }: HoursParams): HoursModel {
  const film = FILM.at(shot);
  const ways: Ways = {
    every: PERIODS[every] ?? 0,
    calls: calls === 1,
    lost: lost === 0 ? null : lost - 1,
  };
  // In the last step, the picture follows the clicks.
  const isFree = film.before.free === 1 && film.after.free === 1;
  const moment = isFree ? tried(ways) : film;
  const end = ways.lost === null ? null : endOf(ways.lost, ways);
  return {
    drawing: draw(WIDE, moment, ways),
    tall: draw(TALL, moment, ways),
    value,
    ways,
    isFirst: every === FIRST.every && calls === FIRST.calls && lost === FIRST.lost,
    lostAt: ways.lost === null ? null : clock(changeOf(ways.lost)),
    until: end === null ? null : clock(end),
  };
}
