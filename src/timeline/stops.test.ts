import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { between } from "../test/arbitraries";
import { nextStop, PREVIOUS_SLACK_SECONDS, previousStop } from "./stops";

/** Start times as a timeline makes them: the first is 0, and they ascend. */
const timeline = fc.array(between(0.5, 10), { minLength: 1, maxLength: 8 }).map((durations) => {
  const starts: number[] = [];
  let total = 0;
  for (const duration of durations) {
    starts.push(total);
    total += duration;
  }
  return { starts, duration: total };
});

const fraction = between(0, 1);

describe("stops", () => {
  test.prop([timeline, fraction])(
    '"next" goes forward to a step start or to the end',
    ({ starts, duration }, f) => {
      const t = f * duration;
      const stop = nextStop(starts, t, duration);
      expect(stop === duration || starts.includes(stop)).toBe(true);
      expect(stop).toBeGreaterThanOrEqual(t);
      if (t < duration) {
        expect(stop).toBeGreaterThan(t);
      }
    },
  );

  test.prop([timeline, fraction])(
    '"previous" goes back to a step start',
    ({ starts, duration }, f) => {
      const t = f * duration;
      const stop = previousStop(starts, t);
      expect(starts.includes(stop)).toBe(true);
      expect(stop).toBeLessThanOrEqual(t);
    },
  );

  it('goes one step further back when "previous" is pressed twice', () => {
    const starts = [0, 2, 6];
    expect(previousStop(starts, 4)).toBe(2);
    expect(previousStop(starts, 2)).toBe(0);
    expect(previousStop(starts, 2 + PREVIOUS_SLACK_SECONDS / 2)).toBe(0);
    expect(previousStop(starts, 0)).toBe(0);
  });

  it('goes to the end when "next" is pressed in the last step', () => {
    expect(nextStop([0, 2, 6], 1, 9)).toBe(2);
    expect(nextStop([0, 2, 6], 6, 9)).toBe(9);
    expect(nextStop([0, 2, 6], 9, 9)).toBe(9);
  });
});
