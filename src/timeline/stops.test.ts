import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { between } from "../test/arbitraries";
import type { Stop } from "./playback";
import { PREVIOUS_SLACK_SECONDS, previousStop } from "./stops";

/** Steps as a scene makes them: the first starts at 0, and each one stands still before its end. */
const timeline = fc
  .array(fc.record({ duration: between(0.5, 10), motion: between(0, 0.9) }), {
    minLength: 1,
    maxLength: 8,
  })
  .map((steps) => {
    const stops: Stop[] = [];
    let total = 0;
    for (const { duration, motion } of steps) {
      stops.push({ start: total, still: total + motion * duration });
      total += duration;
    }
    return { stops, duration: total };
  });

describe("stops", () => {
  test.prop([timeline, between(0, 1)])(
    '"previous" goes back to a step',
    ({ stops, duration }, share) => {
      const t = share * duration;
      const stop = previousStop(stops, t);
      expect(stops).toContain(stop);
      expect(stop.start).toBeLessThanOrEqual(t);
    },
  );

  test.prop([timeline])('goes through all steps when "previous" is pressed again', ({ stops }) => {
    // The film stands, so each button leaves the person where a step stands still.
    const way: Stop[] = [];
    let t = stops.at(-1)?.still ?? 0;
    for (const _ of stops.slice(1)) {
      const stop = previousStop(stops, t);
      way.push(stop);
      t = stop.still;
    }
    const near = stops.some(({ still }, i) => still - (stops[i - 1]?.still ?? -1) < 0.3);
    fc.pre(!near);
    expect(way).toEqual(stops.slice(0, -1).toReversed());
  });

  it("goes to the start of the current step from a later moment of this step", () => {
    const stops = [
      { start: 0, still: 0 },
      { start: 2, still: 3 },
      { start: 6, still: 7 },
    ];
    const from = (t: number) => previousStop(stops, t).start;
    expect([0, 2, 3, 3 + PREVIOUS_SLACK_SECONDS / 2].map(from)).toEqual([0, 0, 0, 0]);
    expect([4, 6, 7].map(from)).toEqual([2, 2, 2]);
    expect(from(8)).toBe(6);
  });
});
