/**
 * Three jobs share one CPU, and each one has a share. A turn is one minute. Each job has a count: a
 * minute counts less if the share is larger. The ready job with the smallest count gets the next minute.
 *
 * A change from one job to another one costs nothing.
 */
import { forAll } from "../../../math/film";

/** The jobs, from top to bottom. If two counts are equal, the upper job goes first. */
export const JOBS = ["game", "video", "backup"] as const;
export type Job = (typeof JOBS)[number];
export type PerJob = Readonly<Record<Job, number>>;

/** The shares of the story. */
export const SHARES: PerJob = { game: 3, video: 2, backup: 1 };
export const LARGEST_SHARE = 3;
/** A minute counts so much for the share 1. All shares up to 3 divide it. */
export const WHOLE = 6;
/** What one minute counts for a job with this share. */
export const stepOf = (share: number): number => WHOLE / share;

/** A job that does not want the CPU for some time. */
export interface Pause {
  readonly job: Job;
  readonly from: number;
  readonly to: number;
  /** True: after the pause, the count moves up to the smallest count of the others. */
  readonly movesUp: boolean;
}
export interface Plan {
  readonly shares: PerJob;
  /** The number of the minutes. */
  readonly until: number;
  readonly pause: Pause | null;
}

/** One minute on the CPU, and the count of the job before it and after it. */
export interface Turn {
  readonly job: Job;
  readonly minute: number;
  readonly from: number;
  readonly to: number;
}
export interface Run {
  readonly turns: readonly Turn[];
  /** The counts at the start of each minute, and after the last one. */
  readonly counts: readonly PerJob[];
}

/** The job with the smallest count among these jobs. */
export const furthestBehind = (counts: PerJob, ready: readonly Job[]): Job =>
  ready.reduce((best, job) => (counts[job] < counts[best] ? job : best), ready[0] ?? JOBS[0]);

export function runOf({ shares, until, pause }: Plan): Run {
  let now = forAll(JOBS, () => 0);
  const turns: Turn[] = [];
  const counts: PerJob[] = [];
  for (let minute = 0; minute <= until; minute++) {
    if (pause?.movesUp === true && minute === pause.to) {
      const { job } = pause;
      const smallest = Math.min(
        ...JOBS.filter((other) => other !== job).map((other) => now[other]),
      );
      now = { ...now, [job]: Math.max(now[job], smallest) };
    }
    counts.push(now);
    if (minute < until) {
      const isAway = pause !== null && pause.from <= minute && minute < pause.to;
      const job = furthestBehind(
        now,
        JOBS.filter((one) => !(isAway && one === pause.job)),
      );
      const [from, to] = [now[job], now[job] + stepOf(shares[job])];
      turns.push({ job, minute, from, to });
      now = { ...now, [job]: to };
    }
  }
  return { turns, counts };
}

/** The minutes of the story: all jobs are at the same count, the game makes a pause, and the end. */
export const TOGETHER = 6;
export const PAUSE = { job: "game", from: 12, to: 18 } as const;
export const STORY_END = 24;
export const storyOf = (movesUp: boolean): Run =>
  runOf({ shares: SHARES, until: STORY_END, pause: { ...PAUSE, movesUp } });
/** In the first idea, each minute counts the same for all jobs. It ends after this minute. */
export const PLAIN_END = 3;

/** The minutes of the last step. */
export const OWN_END = 12;
/** The run of the last step. One minute more, so that the job after the last minute is known. */
export const ownRun = (shares: PerJob): Run => runOf({ shares, until: OWN_END + 1, pause: null });
