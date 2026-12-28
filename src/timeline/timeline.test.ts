import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose, isClose } from "../test/approx";
import { between, real } from "../test/arbitraries";
import { easings } from "./easing";
import { clampTime, compile, locate, type Step, startOf, valuesAt } from "./timeline";

type V = { readonly a: number; readonly b: number; readonly c: number };

const KEYS = ["a", "b", "c"] as const;

/** No easing in `easings` is steeper than this. */
const MAX_EASING_SLOPE = 3;

const value = real(1000);
const initial = fc.record({ a: value, b: value, c: value });

/** Random steps. Each step names some of the keys and gives them a target value. */
function stepsWith(target: fc.Arbitrary<number>): fc.Arbitrary<Step<V>[]> {
  return fc
    .array(
      fc.record({
        duration: between(0.05, 10),
        to: fc.record({ a: target, b: target, c: target }, { requiredKeys: [] }),
        ease: fc.constantFrom(...Object.values(easings)),
      }),
      { minLength: 1, maxLength: 8 },
    )
    .map((list): Step<V>[] => list.map((step, index) => ({ id: `step-${index}`, ...step })));
}

const steps = stepsWith(value);

/**
 * A small whole number, as for an index or a switch. With so few values, a
 * step often names a value and does not change it.
 */
const level = fc.integer({ min: 0, max: 3 });
const levels = fc.record({ a: level, b: level, c: level });
const levelSteps = stepsWith(level);

/**
 * The names of the values that jump: one or two of the three keys. So each
 * timeline has a value that jumps and a value that moves smoothly.
 */
const snapKeys = fc.subarray([...KEYS], { minLength: 1, maxLength: 2 });

/** Any snap list: also the empty list and the list of all three keys. */
const anySnapKeys = fc.subarray([...KEYS]);

/** The keys that are not in the snap list. */
function smoothKeys(snap: readonly string[]): readonly (keyof V)[] {
  return KEYS.filter((key) => !snap.includes(key));
}

/** Any time, also before the start and after the end of a timeline. */
const time = between(-5, 100);

/** A position in a timeline as a part of its duration: 0 is the start, 1 is the end. */
const fraction = between(0, 1);

/**
 * A position in a step as a part of its duration. The end is not included:
 * it belongs to the next step.
 */
const inside = between(0, 0.99);

/**
 * A position in a step, with both ends. Two of three positions are near the
 * start or near the end of the step, where a wrong border shows.
 */
const nearBorders = fc.oneof(between(0, 1), between(0, 0.01), between(0.99, 1));

describe("compile", () => {
  test.prop([fc.array(fc.integer({ min: 1, max: 900 }), { minLength: 1, maxLength: 60 })])(
    "a step after many steps in hundredths of a second starts exactly at a hundredth",
    (hundredths) => {
      const list = hundredths.map((n, i) => ({ id: `${i}`, duration: n / 100 }));
      let sum = 0;
      const ends = hundredths.map((n) => {
        sum += n;
        return sum / 100;
      });
      expect(compile({ a: 0 }, list).segments.map(({ end }) => end)).toEqual(ends);
    },
  );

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

describe("snap values", () => {
  test.prop([initial, steps, fraction, time])(
    "an empty snap list gives the same results as no option",
    (start, list, f, anyTime) => {
      const plain = compile(start, list);
      const empty = compile(start, list, { snap: [] });
      expect(plain.snap.size).toBe(0);
      expect(empty).toEqual(plain);
      expect(compile(start, list, {})).toEqual(plain);
      for (const segment of empty.segments) {
        expect(segment.entry).toBe(segment.from);
      }
      for (const t of [f * plain.duration, anyTime]) {
        expect(valuesAt(empty, t)).toEqual(valuesAt(plain, t));
      }
    },
  );

  test.prop([initial, steps, snapKeys, fraction, time])(
    "a snap value is exactly the end value of the step that contains the time",
    (start, list, snap, f, anyTime) => {
      const timeline = compile(start, list, { snap });
      for (const t of [f * timeline.duration, anyTime]) {
        const segment = timeline.segments[locate(timeline, t).index];
        const values = valuesAt(timeline, t);
        for (const key of snap) {
          expect(values[key]).toBe(segment?.to[key]);
        }
      }
    },
  );

  test.prop([initial, steps, snapKeys, fraction])(
    "a snap value takes only its initial value and the values that the steps give it",
    (start, list, snap, f) => {
      const timeline = compile(start, list, { snap });
      const values = valuesAt(timeline, f * timeline.duration);
      for (const key of snap) {
        const allowed = [start[key], ...list.flatMap((step) => step.to?.[key] ?? [])];
        expect(allowed).toContain(values[key]);
      }
    },
  );

  test.prop([initial, steps, snapKeys, inside])(
    "a step that does not name a snap value keeps the value of the step before",
    (start, list, snap, u) => {
      const timeline = compile(start, list, { snap });
      const expected = { ...start };
      timeline.segments.forEach((segment, index) => {
        const values = valuesAt(timeline, segment.start + u * (segment.end - segment.start));
        for (const key of snap) {
          expected[key] = list[index]?.to?.[key] ?? expected[key];
          expect(values[key]).toBe(expected[key]);
        }
      });
    },
  );

  test.prop([initial, steps, snapKeys])(
    "a snap value has its new value at the exact start of a step, and its old value just before",
    (start, list, snap) => {
      const timeline = compile(start, list, { snap });
      for (const segment of timeline.segments) {
        const atStart = valuesAt(timeline, segment.start);
        for (const key of snap) {
          expect(atStart[key]).toBe(segment.to[key]);
        }
        if (segment.start > 0) {
          const justBefore = valuesAt(timeline, segment.start - 1e-9);
          for (const key of snap) {
            expect(justBefore[key]).toBe(segment.from[key]);
          }
        }
      }
    },
  );

  test.prop([initial, steps, snapKeys, fraction, time])(
    "a value that is not in the snap list moves as in a timeline without snap values",
    (start, list, snap, f, anyTime) => {
      const plain = compile(start, list);
      const timeline = compile(start, list, { snap });
      const starts = plain.segments.map((segment) => segment.start);
      for (const t of [f * plain.duration, anyTime, ...starts]) {
        for (const key of smoothKeys(snap)) {
          expect(valuesAt(timeline, t)[key]).toBe(valuesAt(plain, t)[key]);
        }
      }
    },
  );

  test.prop([initial, steps, snapKeys])(
    "a value that is not in the snap list is at the mean in the middle of a linear step",
    (start, list, snap) => {
      const linearList = list.map((step): Step<V> => ({ ...step, ease: easings.linear }));
      const timeline = compile(start, linearList, { snap });
      for (const segment of timeline.segments) {
        const values = valuesAt(timeline, (segment.start + segment.end) / 2);
        for (const key of smoothKeys(snap)) {
          const from = segment.from[key];
          const to = segment.to[key];
          // The mean can be near 0 when from and to are large. So the tolerance
          // follows the size of from and to.
          const tolerance = 1e-9 * Math.max(1, Math.abs(from), Math.abs(to));
          expect(isClose(values[key], (from + to) / 2, 1e-9, tolerance)).toBe(true);
        }
      }
    },
  );

  test.prop([initial, steps, snapKeys])(
    "entry is from, but each snap value has its end value",
    (start, list, snap) => {
      for (const segment of compile(start, list, { snap }).segments) {
        for (const key of snap) {
          expect(segment.entry[key]).toBe(segment.to[key]);
        }
        for (const key of smoothKeys(snap)) {
          expect(segment.entry[key]).toBe(segment.from[key]);
        }
        expect(Object.keys(segment.entry)).toEqual(Object.keys(segment.from));
      }
    },
  );

  test.prop([levels, levelSteps, snapKeys])(
    "entry is the same object as from when no snap value changes in the step",
    (start, list, snap) => {
      for (const segment of compile(start, list, { snap }).segments) {
        const changes = snap.some((key) => segment.to[key] !== segment.from[key]);
        if (changes) {
          expect(segment.entry).not.toBe(segment.from);
        } else {
          expect(segment.entry).toBe(segment.from);
        }
      }
    },
  );

  test.prop([initial, steps, anySnapKeys])(
    "the timeline has exactly the names of the snap list, also a name that no step changes",
    (start, list, snap) => {
      expect(compile(start, list, { snap }).snap).toEqual(new Set(snap));
      const still = list.map((step): Step<V> => ({ id: step.id, duration: step.duration }));
      expect(compile(start, still, { snap }).snap).toEqual(new Set(snap));
    },
  );

  test.prop([initial, steps, anySnapKeys])(
    "the order of the snap names does not matter, and a name can be given two times",
    (start, list, snap) => {
      const again = [...snap, ...snap].reverse();
      expect(compile(start, list, { snap: again })).toEqual(compile(start, list, { snap }));
    },
  );

  test.prop([initial, steps, anySnapKeys, between(0, 1e6)])(
    "at the start of a step, the values are exactly the entry of the step",
    (start, list, snap, beyond) => {
      const timeline = compile(start, list, { snap });
      for (const segment of timeline.segments) {
        expect(valuesAt(timeline, segment.start)).toBe(segment.entry);
      }
      expect(valuesAt(timeline, -beyond)).toBe(timeline.segments[0]?.entry);
    },
  );

  test.prop([initial, steps, anySnapKeys, between(0, 1e6)])(
    "at the end of the timeline, the values are exactly the end values of the last step",
    (start, list, snap, beyond) => {
      const timeline = compile(start, list, { snap });
      const last = timeline.segments.at(-1);
      expect(last).toBeDefined();
      expect(valuesAt(timeline, timeline.duration)).toBe(last?.to);
      expect(valuesAt(timeline, timeline.duration + beyond)).toBe(last?.to);
    },
  );

  test.prop([initial, steps, snapKeys, nearBorders])(
    "a value that is not in the snap list follows the easing of its step, also near the borders",
    (start, list, snap, u) => {
      const timeline = compile(start, list, { snap });
      // The expected values come from the input, not from the segments.
      let before: V = start;
      timeline.segments.forEach((segment, index) => {
        const step = list[index];
        const after: V = { ...before, ...step?.to };
        const k = (step?.ease ?? easings.easeInOut)(u);
        const values = valuesAt(timeline, segment.start + u * (segment.end - segment.start));
        for (const key of smoothKeys(snap)) {
          const from = before[key];
          const to = after[key];
          const tolerance = 1e-9 * Math.max(1, Math.abs(from), Math.abs(to));
          expect(isClose(values[key], from + (to - from) * k, 1e-9, tolerance)).toBe(true);
        }
        before = after;
      });
    },
  );

  test.prop([initial, steps, fraction, time])(
    "when all values snap, the values are the end values of the step for the whole step",
    (start, list, f, anyTime) => {
      const timeline = compile(start, list, { snap: [...KEYS] });
      for (const t of [f * timeline.duration, anyTime]) {
        const segment = timeline.segments[locate(timeline, t).index];
        expect(segment).toBeDefined();
        expect(valuesAt(timeline, t)).toEqual(segment?.to);
      }
    },
  );

  it("a switch jumps at the start of its step, and a position moves smoothly", () => {
    const timeline = compile(
      { on: 0, x: 0 },
      [
        { id: "wait", duration: 2 },
        { id: "go", duration: 2, to: { on: 1, x: 10 }, ease: easings.linear },
        { id: "back", duration: 2, to: { on: 0 } },
      ],
      { snap: ["on"] },
    );
    expect(timeline.snap).toEqual(new Set(["on"]));
    expect(valuesAt(timeline, 1)).toEqual({ on: 0, x: 0 });
    expect(valuesAt(timeline, 2 - 1e-9)).toEqual({ on: 0, x: 0 });
    expect(valuesAt(timeline, 2)).toEqual({ on: 1, x: 0 });
    expect(valuesAt(timeline, 3)).toEqual({ on: 1, x: 5 });
    expect(valuesAt(timeline, 4 - 1e-9).on).toBe(1);
    expect(valuesAt(timeline, 4)).toEqual({ on: 0, x: 10 });
    expect(valuesAt(timeline, 6)).toEqual({ on: 0, x: 10 });
  });

  it("a snap value that the first step changes never has its initial value", () => {
    const timeline = compile({ index: 0 }, [{ id: "first", duration: 1, to: { index: 2 } }], {
      snap: ["index"],
    });
    for (const t of [-1, 0, 0.5, 1, 2]) {
      expect(valuesAt(timeline, t).index).toBe(2);
    }
  });

  it("the easing does not apply to a snap value", () => {
    const half = () => 0.5;
    const timeline = compile({ a: 0 }, [{ id: "x", duration: 1, to: { a: 4 }, ease: half }], {
      snap: ["a"],
    });
    expect(valuesAt(timeline, 0.5).a).toBe(4);
  });

  it("gives the exact end value, also for a step from 0 to -0", () => {
    const timeline = compile({ a: 0 }, [{ id: "x", duration: 1, to: { a: -0 } }], { snap: ["a"] });
    expect(valuesAt(timeline, 0).a).toBe(-0);
    expect(valuesAt(timeline, 0.5).a).toBe(-0);
  });

  it("rejects a snap name that has no initial value", () => {
    const list = [{ id: "x", duration: 1 }];
    expect(() => compile({ a: 0 }, list, { snap: ["b"] })).toThrow(
      'Snap value "b" has no initial value.',
    );
    expect(() => compile({ a: 0 }, list, { snap: ["a", "toString"] })).toThrow(
      'Snap value "toString" has no initial value.',
    );
    expect(() => compile({ a: 0 }, list, { snap: ["a", "a"] })).not.toThrow();
  });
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
