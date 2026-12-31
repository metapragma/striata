/**
 * Nobody knows how long a job is, so the CPU treats each new job as a short one: it starts
 * on the highest level. A job goes down with the CPU time that it uses. So the level is a
 * measure of the used time, and the highest level first is nearly "short first".
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `run.ts`
 * has the rules, `moment.ts` what each job does at a time, `film.ts` the shots, `form.ts`
 * the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment, NAMES } from "./math/draw";
import { FILM } from "./math/film";
import { type Column, TALL, WIDE } from "./math/form";
import { blocksAt, blocksBefore, runOf } from "./math/moment";
import { levelOf, OWN_LIFT, ownPlan, STORY } from "./math/run";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type LevelParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The minute in the story. */
  readonly now: number;
  /** 0: the story. 1: the run of the person. */
  readonly own: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly start: number;
  /** The last step: the minute, and 1 for each rule that the person has chosen. */
  readonly minute: number;
  readonly countsAll: number;
  readonly lifts: number;
};

export interface LevelModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly start: number;
  /** The last step. */
  readonly own: {
    /** True: both rules are off. */
    readonly plain: boolean;
    /** The job that gets the next minute. Null after the last minute. */
    readonly next: string | null;
    /** True: the next job is alone on the highest level that has a job. */
    readonly alone: boolean;
    /** True: all jobs have just gone to the top. */
    readonly lifted: boolean;
    /** The minutes that each job got. */
    readonly video: number;
    readonly game: number;
  };
}

const OWN_PLANS = [false, true].map((all) => [false, true].map((lifts) => ownPlan(all, lifts)));

export function model(params: LevelParams): LevelModel {
  const { shot, now, own, start, minute } = params;
  const film = FILM.at(shot);
  const [countsAll, lifts] = [params.countsAll === 1, params.lifts === 1];
  const plan = OWN_PLANS[params.countsAll]?.[params.lifts] ?? ownPlan(countsAll, lifts);
  const moment: Moment = {
    shot: film,
    blocks: own === 1 ? blocksBefore(plan, minute) : blocksAt(STORY, film, now),
    minute,
    countsAll,
    lifts,
  };
  const { after, runner = null } = runOf(plan)[minute] ?? {};
  const levels = [...(after?.values() ?? [])].map(({ counted }) => levelOf(counted));
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    start,
    own: {
      plain: !countsAll && !lifts,
      next: runner === null ? null : NAMES[runner as Column].toLowerCase(),
      alone: new Set(levels).size > 1,
      lifted: lifts && minute === OWN_LIFT,
      video: after?.get("video")?.used ?? 0,
      game: after?.get("game")?.used ?? 0,
    },
  };
}
