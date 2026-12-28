/**
 * Where the "previous step" button goes. Pure.
 * `starts` are the start times of the steps, in ascending order.
 */

/** Seconds. Inside this time after a step starts, "previous" goes one step further back. */
export const PREVIOUS_SLACK_SECONDS = 0.25;

/**
 * The start of the current step, or the start of the step before it if the
 * current step has only just started.
 */
export function previousStop(starts: readonly number[], t: number): number {
  let stop = 0;
  for (const start of starts) {
    if (start + PREVIOUS_SLACK_SECONDS < t) {
      stop = start;
    }
  }
  return stop;
}
