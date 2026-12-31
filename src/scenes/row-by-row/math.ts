/**
 * A plan has operations, and each operation has work for each row. Operation by operation, the rows
 * wait between two operations. Row by row, a row goes all the way before the next one starts, so the
 * first answer comes sooner. A sort must wait for its last row, so it takes this away.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `plan.ts` has the rows
 * and the two orders of the work, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { clamp } from "../../math/motion";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { answersAt, FIRST, movesOf } from "./math/plan";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type PipelineParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** How many moves the person sees done. A number after the last move is the last move. */
  readonly clock: number;
  /** Which condition the person has. */
  readonly condition: number;
  /** 1: the plan of the person has a sort at its end. */
  readonly sort: number;
};

/** The answers to the question when the first answer comes. */
export const ANSWERS = ["move 4", "move 8", "move 12"] as const;

export interface PipelineModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly says: number | null;
  /** The move of the first answer in the two orders. */
  readonly byRow: number;
  readonly byOperation: number;
  /** True: the person has not changed anything. */
  readonly untouched: boolean;
}

export const shotOf = FILM.numberOf;

export function model(params: PipelineParams): PipelineModel {
  const plan = { condition: params.condition, sort: params.sort === 1 };
  const moves = movesOf(plan);
  const moment: Moment = {
    shot: FILM.at(params.shot),
    plan,
    clock: clamp(params.clock, 0, moves),
  };
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, moment);
    },
    get tall() {
      return draw(TALL, moment);
    },
    says: params.says > 0 ? params.says : null,
    byRow: answersAt(plan, "by row")[0] ?? moves,
    byOperation: answersAt(plan, "by operation")[0] ?? moves,
    untouched: params.condition === 0 && plan.sort && params.clock === FIRST,
  };
}
