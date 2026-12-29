import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose } from "../test/approx";
import { between, real } from "../test/arbitraries";
import { easings } from "./easing";
import { clampTime, compile, locate, type Step, startOf, valuesAt } from "./timeline";

type V = { readonly a: number; readonly b: number; readonly c: number };

const KEYS = ["a", "b", "c"] as const;

/** No easing in `easings` is steeper than this. */
const MAX_EASING_SLOPE = 3;

const value = real(1000);
const initial = fc.record({ a: value, b: value, c: value });

const steps = fc
  .array(
    fc.record({
      duration: between(0.05, 10),
      to: fc.record({ a: value, b: value, c: value }, { requiredKeys: [] }),
      ease: fc.constantFrom(...Object.values(easings)),
    }),
    { minLength: 1, maxLength: 8 },
  )
  .map((list): Step<V>[] => list.map((step, index) => ({ id: `step-${index}`, ...step })));

/** Any time, also before the start and after the end of a timeline. */
const time = between(-5, 100);

/** A position in a timeline as a part of its duration: 0 is the start, 1 is the end. */
const fraction = between(0, 1);

describe("compile", () => {
  test.prop([initial, steps])("the duration is the sum of the step durations", (start, list) => {
    const timeline = compile(start, list);
    const sum = list.reduce((total, step) => total + step.duration, 0);
    expectClose(timeline.duration, sum);
    expect(timeline.segments).toHaveLength(list.length);
  });

  test.prop([initial, steps])(
    "each step starts where the step before it ends, in time and in values",
    (start, list) => {
      const { segments } = compile(start, list);
      expect(segments[0]?.start).toBe(0);
      expect(segments[0]?.from).toEqual(start);
      for (let i = 1; i < segments.length; i += 1) {
        expect(segments[i]?.start).toBe(segments[i - 1]?.end);
        expect(segments[i]?.from).toBe(segments[i - 1]?.to);
      }
    },
  );

  it("rejects input that cannot make a timeline", () => {
    const start = { a: 0 };
    expect(() => compile(start, [])).toThrow(/at least one step/);
    expect(() => compile(start, [{ id: "x", duration: 0 }])).toThrow(/duration/);
    expect(() => compile(start, [{ id: "x", duration: -1 }])).toThrow(/duration/);
    expect(() => compile(start, [{ id: "x", duration: Number.NaN }])).toThrow(/duration/);
    expect(() => compile(start, [{ id: "x", duration: Number.POSITIVE_INFINITY }])).toThrow(
      /duration/,
    );
    expect(() =>
      compile(start, [
        { id: "x", duration: 1 },
        { id: "x", duration: 1 },
      ]),
    ).toThrow(/more than once/);
    expect(() => compile(start, [{ id: "x", duration: 1, to: { a: Number.NaN } }])).toThrow(
      /finite/,
    );
    expect(() => compile({ a: Number.NaN }, [{ id: "x", duration: 1 }])).toThrow(/finite/);
    const unknownKey = { id: "x", duration: 1, to: { b: 1 } } as Step<{ a: number }>;
    expect(() => compile(start, [unknownKey])).toThrow(/no initial value/);
  });
});

describe("locate", () => {
  test.prop([initial, steps, time])("gives a step that contains the time", (start, list, t) => {
    const timeline = compile(start, list);
    const { index, u } = locate(timeline, t);
    const segment = timeline.segments[index];
    expect(segment).toBeDefined();
    expect(u).toBeGreaterThanOrEqual(0);
    expect(u).toBeLessThanOrEqual(1);
    const clamped = clampTime(timeline, t);
    expect(clamped).toBeGreaterThanOrEqual(segment?.start ?? Number.NaN);
    expect(clamped).toBeLessThanOrEqual(segment?.end ?? Number.NaN);
  });

  test.prop([initial, steps])(
    "a time on the border between two steps belongs to the later step",
    (start, list) => {
      const timeline = compile(start, list);
      timeline.segments.forEach((segment, index) => {
        expect(locate(timeline, segment.start)).toEqual({ index, u: 0 });
        expect(startOf(timeline, index)).toBe(segment.start);
      });
      expect(locate(timeline, timeline.duration)).toEqual({
        index: timeline.segments.length - 1,
        u: 1,
      });
    },
  );

  it("counts a time that is not a number as 0", () => {
    const timeline = compile({ a: 0 }, [{ id: "x", duration: 1, to: { a: 1 } }]);
    expect(locate(timeline, Number.NaN)).toEqual({ index: 0, u: 0 });
    expect(startOf(timeline, Number.NaN)).toBe(0);
  });
});

describe("valuesAt", () => {
  test.prop([
    value,
    value,
    between(0.05, 10),
    fraction,
    fc.constantFrom(...Object.values(easings)),
  ])("moves a value along the easing of its step", (from, to, duration, part, ease) => {
    const timeline = compile({ a: from }, [{ id: "move", duration, to: { a: to }, ease }]);
    const expected = from + (to - from) * ease(part);
    expectClose(valuesAt(timeline, part * duration).a, expected, 1e-6);
  });

  it("uses the ease-in-out easing for a step that names none", () => {
    const timeline = compile({ a: 0 }, [{ id: "move", duration: 4, to: { a: 8 } }]);
    expectClose(valuesAt(timeline, 1).a, 8 * easings.easeInOut(0.25));
    expect(easings.easeInOut(0.25)).not.toBe(0.25);
  });

  test.prop([initial, steps])(
    "starts with the initial values and ends with the last values",
    (start, list) => {
      const timeline = compile(start, list);
      const end: V = Object.assign({}, start, ...list.map((step) => step.to));
      expect(valuesAt(timeline, 0)).toEqual(start);
      expect(valuesAt(timeline, timeline.duration)).toEqual(end);
    },
  );

  test.prop([initial, steps, between(0, 1e6)])(
    "a time outside the timeline gives the values of the nearest end",
    (start, list, beyond) => {
      const timeline = compile(start, list);
      expect(valuesAt(timeline, -beyond)).toEqual(valuesAt(timeline, 0));
      expect(valuesAt(timeline, timeline.duration + beyond)).toEqual(
        valuesAt(timeline, timeline.duration),
      );
    },
  );

  test.prop([initial, steps])(
    "at the start of a step, the values are exactly the values that the step starts from",
    (start, list) => {
      const timeline = compile(start, list);
      for (const segment of timeline.segments) {
        expect(valuesAt(timeline, segment.start)).toBe(segment.from);
      }
    },
  );

  test.prop([initial, steps, fraction])(
    "inside a step, each value is between its start value and its end value",
    (start, list, f) => {
      const timeline = compile(start, list);
      const t = f * timeline.duration;
      const segment = timeline.segments[locate(timeline, t).index];
      const values = valuesAt(timeline, t);
      for (const key of KEYS) {
        const from = segment?.from[key] ?? Number.NaN;
        const to = segment?.to[key] ?? Number.NaN;
        const slack = 1e-9 * Math.max(1, Math.abs(from), Math.abs(to));
        expect(values[key]).toBeGreaterThanOrEqual(Math.min(from, to) - slack);
        expect(values[key]).toBeLessThanOrEqual(Math.max(from, to) + slack);
      }
    },
  );

  test.prop([initial, steps])(
    "just before the end of a step, the values are almost the end values",
    (start, list) => {
      const timeline = compile(start, list);
      const remaining = 1e-6;
      for (const segment of timeline.segments) {
        const length = segment.end - segment.start;
        const values = valuesAt(timeline, segment.end - remaining * length);
        for (const key of KEYS) {
          const move = Math.abs(segment.to[key] - segment.from[key]);
          const limit = 2 * MAX_EASING_SLOPE * remaining * move + 1e-9;
          expect(Math.abs(values[key] - segment.to[key])).toBeLessThanOrEqual(limit);
        }
      }
    },
  );

  test.prop([initial, steps, time])(
    "a value that no step moves keeps its initial value",
    (start, list, t) => {
      const withoutC = list.map((step): Step<V> => {
        const { c: _dropped, ...to } = step.to ?? {};
        return { ...step, to };
      });
      const timeline = compile(start, withoutC);
      expect(valuesAt(timeline, t).c).toBe(start.c);
    },
  );

  test.prop([initial, steps, fraction, fraction])(
    "has no jumps: a small change of time gives a small change of values",
    (start, list, f1, f2) => {
      const timeline = compile(start, list);
      const shortest = Math.min(...list.map((step) => step.duration));
      const largestMove = Math.max(
        ...timeline.segments.flatMap((segment) =>
          KEYS.map((key) => Math.abs(segment.to[key] - segment.from[key])),
        ),
      );
      const t1 = f1 * timeline.duration;
      const t2 = f2 * timeline.duration;
      const limit = (MAX_EASING_SLOPE * largestMove * Math.abs(t1 - t2)) / shortest + 1e-6;
      const first = valuesAt(timeline, t1);
      const second = valuesAt(timeline, t2);
      for (const key of KEYS) {
        expect(Math.abs(first[key] - second[key])).toBeLessThanOrEqual(limit);
      }
    },
  );
});

describe("easings", () => {
  const unit = between(0, 1);

  for (const [name, ease] of Object.entries(easings)) {
    it(`${name} starts at 0 and ends at 1`, () => {
      expect(ease(0)).toBe(0);
      expect(ease(1)).toBe(1);
    });

    test.prop([unit, unit])(
      `${name} does not decrease and is never steeper than the limit`,
      (u1, u2) => {
        const low = Math.min(u1, u2);
        const high = Math.max(u1, u2);
        expect(ease(low)).toBeGreaterThanOrEqual(0);
        expect(ease(high)).toBeLessThanOrEqual(1);
        expect(ease(low)).toBeLessThanOrEqual(ease(high) + 1e-12);
        // The "no jumps" test of the timeline relies on this limit.
        expect(ease(high) - ease(low)).toBeLessThanOrEqual(MAX_EASING_SLOPE * (high - low) + 1e-12);
      },
    );
  }
});
