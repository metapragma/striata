/**
 * Each job has a count of its CPU time, and a minute counts less if the share of the job is larger. The
 * job with the smallest count always goes next. So the counts stay close together, and equal counts mean
 * that each job had exactly its share.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `run.ts` has the
 * rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { JOBS, type Job, OWN_END, ownRun, SHARES, STORY_END, storyOf } from "./math/run";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type FairParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The time now in the story, in minutes. */
  readonly now: number;
  /** 1: the run of the last step, with the shares of the person. */
  readonly own: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly who: number;
  /** The shares in the last step, from 1 to 3. */
  readonly game: number;
  readonly video: number;
  readonly backup: number;
  /** The minute of the last step. */
  readonly minute: number;
};

export interface FairModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly who: number;
  /** The run of the last step. */
  readonly own: {
    /** False: the person has not changed anything. */
    readonly touched: boolean;
    readonly minute: number;
    /** The job that goes next. */
    readonly next: Job;
    /** True: all counts are equal. */
    readonly together: boolean;
    /** True: more than one job has the smallest count. */
    readonly tie: boolean;
  };
}

const STORIES = { stays: storyOf(false), movesUp: storyOf(true) };

export function model({ shot, now, own, who, game, video, backup, minute }: FairParams): FairModel {
  const shares = { game, video, backup };
  const ownNow = ownRun(shares);
  const picture = FILM.at(shot);
  const moment: Moment =
    own === 1
      ? { shot: picture, run: ownNow, shares, now: minute, pause: false }
      : {
          shot: picture,
          run: picture.up > 0 ? STORIES.movesUp : STORIES.stays,
          shares: SHARES,
          now: Math.min(now, STORY_END),
          pause: true,
        };

  const counts = Object.values(ownNow.counts[minute] ?? {});
  const smallest = Math.min(...counts);
  const first = counts.filter((count) => count === smallest).length;
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    who,
    own: {
      touched: minute !== OWN_END || JOBS.some((job) => shares[job] !== SHARES[job]),
      minute,
      next: ownNow.turns[minute]?.job ?? JOBS[0],
      together: first === JOBS.length,
      tie: first > 1,
    },
  };
}
