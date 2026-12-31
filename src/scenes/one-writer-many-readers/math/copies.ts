import { forAll } from "../../../math/film";

/**
 * Three CPUs use one piece of memory with one number. Each CPU can keep a copy of it. A read needs a
 * copy. A write needs the only copy, so all other copies go away first. If a CPU does not have what
 * it needs, it sends a message to the memory or to the other caches: this is a trip.
 */
export const CPUS = ["A", "B", "C"] as const;
/** The number before the first step. */
export const AT_START = 5;

export interface Step {
  /** The place of the CPU in `CPUS`. */
  readonly cpu: number;
  readonly writes: boolean;
}

/** What is true directly after a step. */
export interface Moment extends Step {
  /** The CPUs that have a copy. */
  readonly holders: readonly number[];
  /** The CPU that has changed the number, while it is alone with its copy. */
  readonly writer: number | null;
  /** All copies have this number. Each write adds 1. */
  readonly value: number;
  readonly trip: boolean;
  /** True: this CPU had a copy before the step. */
  readonly had: boolean;
  /** How many other copies went away. */
  readonly gone: number;
}

export function run(steps: readonly Step[]): readonly Moment[] {
  let holders: readonly number[] = [];
  let writer: number | null = null;
  let value = AT_START;
  return steps.map(({ cpu, writes }) => {
    const had = holders.includes(cpu);
    const others = holders.filter((other) => other !== cpu);
    const trip = writes ? !had || others.length > 0 : !had;
    if (writes) {
      [holders, writer, value] = [[cpu], cpu, value + 1];
    } else if (!had) {
      [holders, writer] = [[...holders, cpu], null];
    }
    return { cpu, writes, holders, writer, value, trip, had, gone: writes ? others.length : 0 };
  });
}
export const tripsOf = (moments: readonly Moment[]): number =>
  moments.filter(({ trip }) => trip).length;

/** The six things that a person can add to the list, in the order of the buttons. */
export const ACTIONS: readonly Step[] = [false, true].flatMap((writes) =>
  CPUS.map((_, cpu) => ({ cpu, writes })),
);

/** A parameter for each column. 0: no step. From 1: the place in `ACTIONS`, and 1 more. */
export const SLOTS = ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"] as const;
export type Slots = Readonly<Record<(typeof SLOTS)[number], number>>;
export const COLUMNS = SLOTS.length;

export const slotsOf = (steps: readonly Step[]): Slots =>
  forAll(SLOTS, (slot) => {
    const step = steps[SLOTS.indexOf(slot)];
    return 1 + ACTIONS.findIndex(({ cpu, writes }) => cpu === step?.cpu && writes === step.writes);
  });
/** The steps up to the first column without one. */
export function stepsOf(slots: Slots): readonly Step[] {
  const steps = SLOTS.map((slot) => ACTIONS[slots[slot] - 1]);
  const end = steps.indexOf(undefined);
  return steps.slice(0, end < 0 ? COLUMNS : end).flatMap((step) => step ?? []);
}
/** One more step. If the row is full, a new row begins. */
export const withStep = (steps: readonly Step[], step: Step): readonly Step[] =>
  steps.length < COLUMNS ? [...steps, step] : [step];

const by = (cpu: number, writes: boolean): Step => ({ cpu, writes });
/** The story: three CPUs read, B reads again, A writes three times, and B reads. */
export const STORY = [
  by(0, false),
  by(1, false),
  by(2, false),
  by(1, false),
  by(0, true),
  by(0, true),
  by(0, true),
  by(1, false),
] as const;
/** The step in which the other copies go away for the first time. */
export const FIRST_WRITE = STORY.findIndex(({ writes }) => writes);
/** The steps in the last step of the scene, before a click. */
export const FIRST = STORY.slice(0, 3);

/** A counts in x, and B counts in y. They write in turns. */
export const TURNS = Array.from({ length: COLUMNS }, (_, i) => by(i % 2, true));
/** The two counters after the first `count` steps. */
export const countersAfter = (count: number): readonly [x: number, y: number] => [
  Math.ceil(count / 2),
  Math.floor(count / 2),
];
