/**
 * A timeline is a list of steps. Each step moves some named numbers to new
 * values in a given time. The values at any time t are a pure function of t,
 * so a scene can be played, stopped and scrubbed, and a test or a screenshot
 * can ask for any moment directly.
 *
 * Most values move smoothly from the start of a step to its end. A snap value
 * jumps. Use it for a whole number with a discrete meaning: an index, a
 * switch. It never has a value between the old value and the new value. It
 * has the new value for the whole step.
 *
 * Pure: no graphics, no DOM, no clock. The caller supplies t.
 */
import { type Easing, easeInOut } from "./easing";

/** Named numbers. Everything that a timeline can move is a number. */
export type Values = Readonly<Record<string, number>>;

export interface Step<V extends Values> {
  readonly id: string;
  /** Seconds. Must be finite and greater than 0. */
  readonly duration: number;
  /**
   * Values at the end of the step. A key that is not given keeps its value.
   * A snap value has its value from here for the whole step.
   */
  readonly to?: Partial<V>;
  /** Default: easeInOut. */
  readonly ease?: Easing;
}

export interface Segment<V extends Values> {
  readonly id: string;
  readonly start: number;
  readonly end: number;
  /** Values at the end of the step before. For the first step: the initial values. */
  readonly from: V;
  /**
   * Values at the start of this step. The same as `from`, but each snap value
   * already has its value from `to`. If no snap value changes in this step,
   * it is the same object as `from`.
   */
  readonly entry: V;
  /** Values at the end of this step. */
  readonly to: V;
  /** The easing of the values that move smoothly. It does not apply to a snap value. */
  readonly ease: Easing;
}

export interface Timeline<V extends Values> {
  /** Seconds. The sum of all step durations. */
  readonly duration: number;
  readonly segments: readonly Segment<V>[];
  /** The names of the values that jump. Empty if no value jumps. */
  readonly snap: ReadonlySet<string>;
}

export interface Position {
  /** Index of the step that contains t. */
  readonly index: number;
  /** Progress in that step, from 0 to 1. */
  readonly u: number;
}

/**
 * The sum of two times. A sum has a small error, for example 25.390000000000008,
 * and a link and the time slider could then have two different numbers. 15 digits
 * are enough for a time, and they have no such error.
 */
export function sumOf(start: number, duration: number): number {
  return start === 0 ? duration : Number((start + duration).toPrecision(15));
}

/**
 * Checks the steps and calculates where each step starts and which values it
 * starts from. Throws an error for input that cannot make a timeline.
 *
 * `options.snap` gives the names of the values that jump. Such a value takes
 * its new value at the start of the step that changes it. So if the first
 * step changes it, the timeline never shows its initial value.
 */
export function compile<V extends Values>(
  initial: V,
  steps: readonly Step<V>[],
  options?: { readonly snap?: readonly string[] },
): Timeline<V> {
  if (steps.length === 0) {
    throw new Error("A timeline needs at least one step.");
  }
  for (const [key, value] of Object.entries(initial)) {
    if (!Number.isFinite(value)) {
      throw new Error(`Initial value "${key}" must be a finite number.`);
    }
  }
  const snap = new Set(options?.snap);
  for (const key of snap) {
    if (!Object.hasOwn(initial, key)) {
      throw new Error(`Snap value "${key}" has no initial value.`);
    }
  }

  const seen = new Set<string>();
  const segments: Segment<V>[] = [];
  let start = 0;
  let from = initial;

  for (const step of steps) {
    if (seen.has(step.id)) {
      throw new Error(`Step id "${step.id}" is used more than once.`);
    }
    seen.add(step.id);
    if (!Number.isFinite(step.duration) || step.duration <= 0) {
      throw new Error(`Step "${step.id}" must have a duration greater than 0.`);
    }

    const changes: Record<string, number> = {};
    for (const [key, value] of Object.entries(step.to ?? {})) {
      if (!Object.hasOwn(initial, key)) {
        throw new Error(`Step "${step.id}" moves "${key}", which has no initial value.`);
      }
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new Error(`Step "${step.id}" moves "${key}" to a value that is not a finite number.`);
      }
      changes[key] = value;
    }

    const to = { ...from, ...changes } as V;
    const end = sumOf(start, step.duration);
    const entry = entryOf(from, to, snap);
    segments.push({ id: step.id, start, end, from, entry, to, ease: step.ease ?? easeInOut });
    start = end;
    from = to;
  }

  return { duration: start, segments, snap };
}

/** Limits t to the timeline. A time that is not a number counts as 0. */
export function clampTime<V extends Values>(timeline: Timeline<V>, t: number): number {
  if (Number.isNaN(t)) {
    return 0;
  }
  return Math.min(Math.max(t, 0), timeline.duration);
}

/**
 * Finds the step that contains t. A time on the border between two steps
 * belongs to the later step. The end of the timeline belongs to the last step.
 */
export function locate<V extends Values>(timeline: Timeline<V>, t: number): Position {
  const time = clampTime(timeline, t);
  const last = timeline.segments.length - 1;
  let index = last;
  for (let i = 0; i < last; i += 1) {
    if (time < segmentAt(timeline, i).end) {
      index = i;
      break;
    }
  }
  const segment = segmentAt(timeline, index);
  const u = (time - segment.start) / (segment.end - segment.start);
  return { index, u: Math.min(Math.max(u, 0), 1) };
}

/**
 * The directed values at time t.
 *
 * A snap value has the end value of the step that contains t. It has this
 * value for the whole step, also at the exact start of the step. So it changes
 * only at the border between two steps. Each other value moves smoothly from
 * the start value of the step to its end value.
 */
export function valuesAt<V extends Values>(timeline: Timeline<V>, t: number): V {
  const { index, u } = locate(timeline, t);
  const segment = segmentAt(timeline, index);
  // The ends are exact, so that the values that do not snap are continuous
  // across steps for any easing.
  if (u <= 0) {
    return segment.entry;
  }
  if (u >= 1) {
    return segment.to;
  }
  const k = segment.ease(u);
  const values: Record<string, number> = {};
  // A snap value is the same in `entry` and in `to`. So it does not move, and
  // the easing does not apply to it.
  for (const [key, a] of Object.entries(segment.entry)) {
    const b = segment.to[key] ?? a;
    values[key] = a === b ? a : a + (b - a) * k;
  }
  return values as V;
}

/** The time at which a step starts. The index is limited to the existing steps. */
export function startOf<V extends Values>(timeline: Timeline<V>, index: number): number {
  const last = timeline.segments.length - 1;
  const safe = Number.isNaN(index) ? 0 : Math.min(Math.max(Math.trunc(index), 0), last);
  return segmentAt(timeline, safe).start;
}

/**
 * The values at the start of a step: `from`, but each snap value has its value
 * from `to`. Gives `from` itself if no snap value changes, so that nothing is
 * copied without need.
 */
function entryOf<V extends Values>(from: V, to: V, snap: ReadonlySet<string>): V {
  let entry: Record<string, number> | undefined;
  for (const key of snap) {
    const value = to[key];
    // Object.is: a step from 0 to -0 is also a change. So the value is exact.
    if (value !== undefined && !Object.is(value, from[key])) {
      entry ??= { ...from };
      entry[key] = value;
    }
  }
  return entry === undefined ? from : (entry as V);
}

function segmentAt<V extends Values>(timeline: Timeline<V>, index: number): Segment<V> {
  const segment = timeline.segments[index];
  if (segment === undefined) {
    throw new Error(`The timeline has no step ${index}.`);
  }
  return segment;
}
