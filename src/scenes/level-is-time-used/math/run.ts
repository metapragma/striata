/**
 * Jobs share one CPU, and nobody knows how long a job is. Each job is on a level. The first
 * waiting job of the highest level gets the next minute. A job that has used up the minutes
 * of its level goes one level down. So the level says how much CPU time the job has used.
 *
 * All times are whole minutes. A change from one job to another one costs nothing.
 */

/** The minutes that a job can use on a level before it goes down. Nothing is below the last level. */
export const LEVELS = [2, 3, Number.POSITIVE_INFINITY] as const;
/** The minutes that a job has used when it comes to a level. */
export const STARTS: readonly number[] = LEVELS.map((_, level) =>
  LEVELS.slice(0, level).reduce((sum, minutes) => sum + minutes, 0),
);
/** The level of a job that has used so many minutes. 0 is the highest one. */
export const levelOf = (counted: number): number =>
  STARTS.findLastIndex((start) => start <= counted);

export interface Job {
  readonly id: string;
  /** The minute at which it comes. */
  readonly comes: number;
  /** The minutes that it needs. Nobody knows this number before the job is done. */
  readonly work: number;
  /** True: it makes a break after each minute. A break is so short that no other job gets a minute. */
  readonly breaks?: boolean;
}

export interface Plan {
  readonly jobs: readonly Job[];
  /** Before this minute, a break sets the count of a job on its level back to zero. From then on, all minutes count. */
  readonly countsAllFrom: number;
  /** At these minutes, all jobs go to the highest level, and all counts start again. */
  readonly lifts: readonly number[];
  /** The count of the minutes. */
  readonly until: number;
}

/** A job at a moment. */
export interface State {
  /** The minutes that count. The level follows from this number. */
  readonly counted: number;
  /** All minutes that the job has used since it came. */
  readonly used: number;
  readonly done: boolean;
}
export type States = ReadonlyMap<string, State>;

export interface Minute {
  /** The jobs at the end of the minute before. */
  readonly before: States;
  /** The job that would be next if no job came now, and if nothing changed. */
  readonly first: string | null;
  /** The jobs at the start of this minute: a lift, a new way to count, or a new job comes first. */
  readonly after: States;
  /** The job that has the CPU in this minute. Null after the last minute, or if no job is there. */
  readonly runner: string | null;
}

/** All minutes of a run, and at the end one more for the state after the last one. */
export function minutesOf({ jobs, countsAllFrom, lifts, until }: Plan): readonly Minute[] {
  const now = new Map<string, State>();
  /** The minutes since the last lift. */
  const sinceLift = new Map<string, number>();
  /** The jobs that wait on each level. The first one is the next one. */
  let queues: readonly (readonly string[])[] = LEVELS.map(() => []);
  const put = (id: string, level: number) => {
    queues = queues.map((queue, i) => {
      const others = queue.filter((other) => other !== id);
      return i === level ? [...others, id] : others;
    });
  };
  const minutes: Minute[] = [];
  for (let minute = 0; minute <= until; minute++) {
    const before = new Map(now);
    const first = queues.flat()[0] ?? null;
    if (lifts.includes(minute)) {
      queues = LEVELS.map((_, i) => (i === 0 ? queues.flat() : []));
      for (const id of queues.flat()) {
        sinceLift.set(id, 0);
        now.set(id, { counted: 0, used: now.get(id)?.used ?? 0, done: false });
      }
    }
    if (minute === countsAllFrom) {
      for (const id of queues.flat()) {
        const state = now.get(id);
        const counted = sinceLift.get(id) ?? 0;
        if (state === undefined) {
          continue;
        }
        now.set(id, { ...state, counted });
        // On the same level, it keeps its place in the queue.
        if (levelOf(counted) !== levelOf(state.counted)) {
          put(id, levelOf(counted));
        }
      }
    }
    for (const { id } of jobs.filter(({ comes }) => comes === minute)) {
      now.set(id, { counted: 0, used: 0, done: false });
      sinceLift.set(id, 0);
      put(id, 0);
    }
    const runner = minute === until ? null : (queues.flat()[0] ?? null);
    minutes.push({ before, first, after: new Map(now), runner });

    const [job, state] = [jobs.find(({ id }) => id === runner), now.get(runner ?? "")];
    if (runner === null || job === undefined || state === undefined) {
      continue;
    }
    const level = levelOf(state.counted);
    const used = state.used + 1;
    const done = used === job.work;
    const forgets = job.breaks === true && minute < countsAllFrom;
    const counted = forgets && !done ? (STARTS[level] ?? 0) : state.counted + 1;
    sinceLift.set(runner, (sinceLift.get(runner) ?? 0) + 1);
    now.set(runner, { counted, used, done });
    if (done) {
      queues = queues.map((queue) => queue.filter((id) => id !== runner));
    } else {
      put(runner, levelOf(counted));
    }
  }
  return minutes;
}

const NEVER = Number.POSITIVE_INFINITY;

/** A job for which no end is in the picture. */
const LONG = NEVER;

/** The minutes of the story at which something changes that is not only a new job. */
export const RECOUNT = 15;
export const LIFT = 20;

/** The story, from its first to its last minute. */
export const STORY: Plan = {
  jobs: [
    { id: "video", comes: 0, work: LONG },
    { id: "mail", comes: 5, work: 1 },
    { id: "photo", comes: 6, work: 4 },
    { id: "game", comes: 10, work: LONG, breaks: true },
    { id: "mail 2", comes: 17, work: 1 },
    { id: "mail 3", comes: 18, work: 1 },
    { id: "mail 4", comes: 19, work: 1 },
    { id: "mail 5", comes: 20, work: 1 },
  ],
  countsAllFrom: RECOUNT,
  lifts: [LIFT],
  until: 23,
};

/** The minutes of the last step. */
export const OWN_END = 10;
export const OWN_LIFT = 5;

/** The last step: the video and the game come at the same time, and the person chooses the rules. */
export const ownPlan = (countsAll: boolean, lifts: boolean): Plan => ({
  jobs: [
    { id: "video", comes: 0, work: LONG },
    { id: "game", comes: 0, work: LONG, breaks: true },
  ],
  countsAllFrom: countsAll ? 0 : NEVER,
  lifts: lifts ? [OWN_LIFT] : [],
  until: OWN_END,
});
