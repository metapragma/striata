/** What each job does at a moment of a run: its place on the way down, and its state. */
import { mix, smooth, within } from "../../../math/motion";
import type { Shot } from "./film";
import type { Column } from "./form";
import { type Job, type Minute, minutesOf, type Plan } from "./run";

/** The words in a block. All mails have one column, and each of them has a block. */
export type StateName = "waits" | "works" | "break" | "done" | "next";

export interface Block {
  readonly id: string;
  readonly column: Column;
  /** The minutes that count: the block is directly below them. */
  readonly counted: number;
  /** The whole minutes of CPU time since the job came. */
  readonly used: number;
  /** How much of each state is there. The sum is 1. */
  readonly state: Readonly<Record<StateName, number>>;
  /** 0 before the job comes, and after a short job has made room for the next one. */
  readonly strength: number;
}

/** A job changes its state in this part of a minute. */
const CHANGE = 0.2;
/** A job with a break works in the first part of its minute. After that, it goes back up. */
export const BREAK = 0.6;
/** One of many mails comes in the first part of a minute, and goes in the last one. */
const MAIL_COMES = 0.25;
const MAIL_GOES = 0.75;

const columnOf = ({ id }: Job): Column => id.split(" ")[0] as Column;
/** The mails that come one after the other, without a rest between them. */
const isOneOfMany = ({ id }: Job): boolean => id.includes(" ");
/** After a job is done, its place is free for the next job of its column. */
const makesRoom = ({ jobs }: Plan, job: Job, now: number): boolean =>
  jobs.some(
    (other) => columnOf(other) === columnOf(job) && other.comes > job.comes && other.comes <= now,
  );

const NOTHING = { waits: 0, works: 0, break: 0, done: 0, next: 0 } as const;
const only = (name: StateName) => ({ ...NOTHING, [name]: 1 });

/** What a job does in a part of the minute that it has. */
interface Way {
  /** How far it goes down. */
  readonly down: number;
  /** 1: this minute is in its CPU time. */
  readonly full: number;
  readonly rests: number;
  readonly done: number;
  readonly strength: number;
}

/** A break sets the count on the level back to zero, so the job goes down and up again. */
const withBreak = (part: number): Way => ({
  down: within(part, 0, BREAK) - smooth(within(part, BREAK + 0.12, 1)),
  full: part >= BREAK ? 1 : 0,
  rests: smooth(within(part, BREAK, BREAK + 0.1)) * (1 - smooth(within(part, 0.9, 1))),
  done: 0,
  strength: 1,
});
/** One of many mails goes away at the end of its minute. `from`: it does not start before it is there. */
const asOneOfMany = (part: number, from: number): Way => ({
  down: within(part, from, MAIL_GOES),
  full: part >= MAIL_GOES ? 1 : 0,
  rests: 0,
  done: 0,
  strength: 1 - smooth(within(part, MAIL_GOES, 1)),
});
const evenly = (part: number, isLast: boolean): Way => ({
  down: part,
  full: 0,
  rests: 0,
  done: isLast ? smooth(within(part, 1 - CHANGE, 1)) : 0,
  strength: 1,
});
const STILL: Way = { down: 0, full: 0, rests: 0, done: 0, strength: 1 };

/**
 * The job that gets the CPU back when a job is done at the start of a minute, until the next
 * minute starts. Null: no job is done there, or one more of many mails takes the CPU at once.
 */
function goesOn(plan: Plan, minute: number): string | null {
  const minutes = runOf(plan);
  const isDone = minutes[minute]?.before.get(minutes[minute - 1]?.runner ?? "")?.done === true;
  if (!isDone || plan.jobs.some((job) => job.comes === minute && isOneOfMany(job))) {
    return null;
  }
  return minutes[minute]?.first ?? null;
}

/** The block of a job at a time of a run. Null: the job is not there yet. */
function blockAt(plan: Plan, shot: Shot, now: number, job: Job): Block | null {
  const minutes = runOf(plan);
  const whole = Math.floor(now);
  const part = now - whole;
  const minute = minutes[whole];
  const { id, comes } = job;
  const own = minute?.after.get(id);
  if (minute === undefined || own === undefined) {
    return null;
  }
  const base = { id, column: columnOf(job) };
  if (own.done) {
    const strength = isOneOfMany(job) || makesRoom(plan, job, now) ? 0 : 1;
    return { ...base, counted: own.counted, used: own.used, state: only("done"), strength };
  }

  const many = isOneOfMany(job);
  const then = part > 0 && minute.runner === id ? minutes[whole + 1]?.before.get(id) : undefined;
  const way =
    then === undefined
      ? STILL
      : then.counted <= own.counted
        ? withBreak(part)
        : many
          ? asOneOfMany(part, comes === whole ? MAIL_COMES : 0)
          : evenly(part, then.done);
  // At the start of a minute, a lift or a new count can be on its way.
  const before = part > 0 ? own.counted : (minute.before.get(id)?.counted ?? own.counted);
  // The job that worked before keeps its state until the next one starts. If it is done,
  // another one goes on for this time.
  const starts = smooth(within(part, 0, CHANGE));
  const worked = minutes[whole - 1]?.runner === id || goesOn(plan, whole) === id;
  const takes = goesOn(plan, whole + 1) === id ? smooth(within(part, 1 - CHANGE, 1)) : 0;
  const works = (minute.runner === id ? starts : takes) + (worked ? 1 - starts : 0);
  return {
    ...base,
    counted: mix(before, own.counted, changeOf(plan, shot, whole)) + way.down,
    used: own.used + way.full,
    state: {
      ...NOTHING,
      waits: 1 - works,
      works: works * (1 - way.rests - way.done),
      break: works * way.rests,
      done: works * way.done,
    },
    strength: way.strength * (many ? smooth(within(now - comes, 0, MAIL_COMES)) : 1),
  };
}

/** How far the lift or the new count of this minute is. */
const changeOf = ({ lifts, countsAllFrom }: Plan, { lift, recount }: Shot, minute: number) =>
  lifts.includes(minute) ? lift : countsAllFrom === minute ? recount : 1;

const RUNS = new WeakMap<Plan, readonly Minute[]>();
/** The minutes of a plan. A plan does not change, so they are calculated one time. */
export function runOf(plan: Plan): readonly Minute[] {
  const known = RUNS.get(plan) ?? minutesOf(plan);
  RUNS.set(plan, known);
  return known;
}

/** The blocks of a run at a time. */
export const blocksAt = (plan: Plan, shot: Shot, now: number): readonly Block[] =>
  plan.jobs.flatMap((job) => blockAt(plan, shot, now, job) ?? []);

/** The blocks at the start of a minute: the job that gets it is marked. */
export const blocksBefore = (plan: Plan, minute: number): readonly Block[] => {
  const { after, runner } = runOf(plan)[minute] ?? {};
  return plan.jobs.flatMap((job) => {
    const own = after?.get(job.id);
    return own === undefined
      ? []
      : [
          {
            id: job.id,
            column: columnOf(job),
            counted: own.counted,
            used: own.used,
            state: only(runner === job.id ? "next" : "waits"),
            strength: 1,
          },
        ];
  });
};
