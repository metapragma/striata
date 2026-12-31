/**
 * A robot walks on a board of points, and at one point there is a hole. Nobody can try all its runs. But a
 * person can choose a set of points that has the start and not the hole. If no single step leads out of this
 * set, then no run leads out of it, and the robot never falls into the hole.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `board.ts` has the points, the
 * steps and the sets, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import {
  HOLE,
  isIn,
  isSame,
  type Point,
  pointsBefore,
  runsOf,
  runTo,
  SETS,
  START,
  stepsOut,
} from "./math/board";
import { draw, type Moment, partOf } from "./math/draw";
import { FILM, MANY, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type FenceParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly guess: number;
  // The choices of the person in the last step.
  /** The number of the set in `SETS`. */
  readonly set: number;
  /** The point with the hole. */
  readonly holeX: number;
  readonly holeY: number;
};

export interface FenceModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number;
  /** The number of all runs with ten steps, as text. */
  readonly runs: string;
  /** True: the person has not changed the set or the hole. */
  readonly isFirst: boolean;
  /** True: the set of the person passes the check. So no run comes into the hole. */
  readonly passes: boolean;
  /** The number of steps of a run from the start into the hole. Null: the set does not show one. */
  readonly fall: number | null;
}

export function model({ shot, guess, set, holeX, holeY }: FenceParams): FenceModel {
  const film = FILM.at(shot);
  const isFree = film.free === 1;
  const chosenSet = SETS[set] ?? SETS[0];
  // The robot stands at the start, so the hole cannot be there.
  const hole: Point = isFree && !isSame([holeX, holeY], START) ? [holeX, holeY] : HOLE;
  // The same run in both forms, so it stays in the smaller one.
  const run = chosenSet === "rows" ? runTo(hole, partOf(TALL, hole)) : null;
  const chosen =
    chosenSet === "all"
      ? pointsBefore(hole).map((from) => [from, hole] as const)
      : (run ?? []).slice(1).map((to, i) => [run?.[i] ?? to, to] as const);
  const moment: Moment = isFree
    ? { shot: tried(chosenSet, hole), hole, set: chosenSet, chosen }
    : { shot: film, hole, set: SETS[0], chosen: [] };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess,
    runs: runsOf(MANY).toLocaleString("en-US"),
    isFirst: chosenSet === SETS[0] && isSame(hole, HOLE),
    passes: !isIn(chosenSet, hole, hole) && stepsOut(chosenSet, hole) === 0,
    fall: run === null ? null : run.length - 1,
  };
}
