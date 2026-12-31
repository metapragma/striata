/**
 * Three jobs share one CPU. At each minute, one of them runs, and all others that are
 * there wait. A job is done after its waiting and its own work.
 *
 * All times are whole minutes. Each job only uses the CPU, its length is known, and a
 * change from one job to another one costs nothing.
 */

export type Job = "video" | "photo" | "mail";
export const JOBS: readonly Job[] = ["video", "photo", "mail"];
export type Work = Readonly<Record<Job, number>>;
/** The work of each job, in minutes. */
export const WORK: Work = { video: 7, photo: 4, mail: 1 };
/** The end of the picture: the work of all jobs together. */
export const END = 12;

/** The jobs in the order of the queue. */
export type Order = readonly Job[];

/** Who gets the CPU next. */
export type Rule =
  /** The first one in the queue, until it is done. */
  | "queue"
  /** One minute for each job, in turns. */
  | "turns"
  /** The one that needs the least time until it is done. */
  | "least left";

export interface Plan {
  readonly order: Order;
  readonly rule: Rule;
  /** The minute at which a job comes. The others are there at the start. */
  readonly comes?: Partial<Work>;
}

/** A piece of the row of a job: `runner` has the CPU. If this is another job, the job waits for it. */
export interface Piece {
  readonly runner: Job;
  readonly from: number;
  readonly to: number;
}

/** One job in a run: from the minute at which it comes to the minute at which it is done. */
export interface Row {
  readonly job: Job;
  readonly from: number;
  readonly to: number;
  readonly pieces: readonly Piece[];
}

/** The job that has the CPU in each minute. Null: no job is there. */
export function runnersOf(
  { order, rule, comes = {} }: Plan,
  work: Work = WORK,
): readonly (Job | null)[] {
  const left = { ...work };
  const runners: (Job | null)[] = [];
  let queue: Order = [];
  for (let time = 0; order.some((job) => left[job] > 0); time++) {
    queue = [...queue, ...order.filter((job) => (comes[job] ?? 0) === time)];
    const [first] = queue;
    if (first === undefined) {
      runners.push(null);
      continue;
    }
    const next =
      rule === "least left"
        ? queue.reduce((best, job) => (left[job] < left[best] ? job : best), first)
        : first;
    runners.push(next);
    left[next] -= 1;
    const others = queue.filter((job) => job !== next);
    // With turns, the job goes to the end of the queue. Else it keeps its place.
    queue = left[next] === 0 ? others : rule === "turns" ? [...others, next] : queue;
  }
  return runners;
}

/** The rows of a run, in the order of the queue. */
export function rowsOf(plan: Plan, work: Work = WORK): readonly Row[] {
  const runners = runnersOf(plan, work);
  return plan.order.map((job): Row => {
    const from = plan.comes?.[job] ?? 0;
    const to = runners.lastIndexOf(job) + 1;
    const pieces: Piece[] = [];
    for (const [i, runner] of runners.slice(from, to).entries()) {
      const last = pieces.at(-1);
      if (runner !== null && last?.runner === runner) {
        pieces[pieces.length - 1] = { ...last, to: from + i + 1 };
      } else if (runner !== null) {
        pieces.push({ runner, from: from + i, to: from + i + 1 });
      }
    }
    return { job, from, to, pieces };
  });
}

/** The time until a job is done, from the minute at which it comes. */
export const timeOf = ({ from, to }: Row): number => to - from;

export const averageOf = (rows: readonly Row[]): number =>
  rows.reduce((sum, row) => sum + timeOf(row), 0) / rows.length;

/** The order after the job at a place has gone one place up. The first place is 0. */
export function movedUp(order: Order, place: number): Order {
  const [above, job] = [order[place - 1], order[place]];
  return above === undefined || job === undefined
    ? order
    : [...order.slice(0, place - 1), job, above, ...order.slice(place + 1)];
}

/** True if somewhere a longer job stands directly before a shorter one. Then a swap of the two helps. */
export const swapHelps = (order: Order, work: Work = WORK): boolean =>
  order.some((job, i) => i > 0 && work[order[i - 1] ?? job] > work[job]);

/** All six orders. The first one has the long job first. */
export const ORDERS: readonly Order[] = JOBS.flatMap((first) =>
  JOBS.filter((job) => job !== first).flatMap((second) =>
    JOBS.filter((job) => job !== first && job !== second).map((third) => [first, second, third]),
  ),
);
export const orderAt = (place: number): Order => ORDERS[place] ?? JOBS;
export const placeOf = (order: Order): number =>
  ORDERS.findIndex((other) => other.every((job, i) => job === order[i]));

/** The runs of the scene that are not only an order: a job comes late, or all take turns. */
export const PLANS = {
  mail: { order: ["video", "mail"], rule: "least left", comes: { mail: 4 } },
  photo: { order: ["video", "photo"], rule: "least left", comes: { photo: 4 } },
  turns: { order: ["video", "photo", "mail"], rule: "turns" },
} as const satisfies Record<string, Plan>;
/** The orders of the scene: from each one to the next one, two neighbours swap. */
export const SWAPS: readonly Order[] = [
  ["video", "photo", "mail"],
  ["video", "mail", "photo"],
  ["mail", "video", "photo"],
  ["mail", "photo", "video"],
];
export const RUN_IDS = ["swaps", "mail", "photo", "turns"] as const;
export type RunId = (typeof RUN_IDS)[number];
