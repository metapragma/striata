/**
 * Where the "previous step" button goes. Pure.
 */
import type { Stop } from "./playback";

/** Seconds. Inside this time after a step stands still, "previous" goes one step further back. */
export const PREVIOUS_SLACK_SECONDS = 0.25;

const START: Stop = { start: 0, still: 0 };

/**
 * The current step, or the step before it if the first motion of the current step is only just
 * over. A person who goes from step to step then comes back in the same way.
 * `stops` are the steps in ascending order.
 */
export function previousStop(stops: readonly Stop[], t: number): Stop {
  return stops.findLast(({ still }) => still + PREVIOUS_SLACK_SECONDS < t) ?? stops[0] ?? START;
}
