/** Two modules for the same queue: one keeps one list, the other one a front list and a back list. */

/** The jobs. Each of them is in the queue one time at most. */
export const JOBS = ["x", "y"] as const;
export type Job = (typeof JOBS)[number];

/** All queues, as the jobs in their order. These are the states of the module with one list. */
export const LISTS: readonly string[] = [
  "",
  ...JOBS,
  ...JOBS.flatMap((job) => JOBS.filter((other) => other !== job).map((other) => job + other)),
];

/** The state of the other module. Both lists are in the order of the queue. */
export interface TwoLists {
  readonly front: string;
  readonly back: string;
}
export const SPLITS: readonly TwoLists[] = LISTS.flatMap((jobs) =>
  Array.from({ length: jobs.length + 1 }, (_, inBack) => ({
    front: jobs.slice(0, jobs.length - inBack),
    back: jobs.slice(jobs.length - inBack),
  })),
);
export const nameOf = ({ front, back }: TwoLists): string => `${front}|${back}`;

export const STEPS = ["add x", "add y", "take", "wrong take"] as const;
export type StepId = (typeof STEPS)[number];

const jobOf = (step: StepId): Job | null =>
  step === "add x" ? "x" : step === "add y" ? "y" : null;

/** A step of the module with one list. The wrong take is only wrong in the other module. */
export function stepOne(step: StepId, list: string): string {
  const job = jobOf(step);
  return job === null ? list.slice(1) : list.includes(job) ? list : list + job;
}

/** A step of the module with two lists. */
export function stepTwo(step: StepId, { front, back }: TwoLists): TwoLists {
  const job = jobOf(step);
  if (job !== null) {
    return (front + back).includes(job) ? { front, back } : { front, back: back + job };
  }
  if (front !== "") {
    return { front: front.slice(1), back };
  }
  // The back list becomes the front list, and then its first job goes. The wrong take forgets this
  // and removes the last job of the back list.
  return step === "wrong take"
    ? { front, back: back.slice(0, -1) }
    : { front: back.slice(1), back: "" };
}

/** What a user sees: the first job, or null if there is none. */
export const firstOfOne = (list: string): string | null => list[0] ?? null;
export const firstOfTwo = ({ front, back }: TwoLists): string | null => (front + back)[0] ?? null;

/** The same steps with the numbers of the states. */
const placeOf = (state: string, names: readonly string[]): number => {
  const place = names.indexOf(state);
  if (place < 0) {
    throw new Error(`There is no state "${state}".`);
  }
  return place;
};
const SPLIT_NAMES = SPLITS.map(nameOf);
export const oneOf = (list: string): number => placeOf(list, LISTS);
export const twoOf = (name: string): number => placeOf(name, SPLIT_NAMES);
export const nextOne = (step: StepId, one: number): number =>
  oneOf(stepOne(step, LISTS[one] ?? ""));
export const nextTwo = (step: StepId, two: number): number =>
  twoOf(nameOf(stepTwo(step, SPLITS[two] ?? { front: "", back: "" })));

/** Our lines: two states with the same jobs in the same order. */
export const isJoined = (one: number, two: number): boolean => {
  const split = SPLITS[two];
  return split !== undefined && LISTS[one] === split.front + split.back;
};
/** The other end of the line at each state with two lists. Each of these states has one line. */
export const PARTNERS: readonly number[] = SPLITS.map(({ front, back }) => oneOf(front + back));
