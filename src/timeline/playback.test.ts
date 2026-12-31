import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose } from "../test/approx";
import { anyNumber, between, real } from "../test/arbitraries";
import {
  advance,
  goOn,
  goTo,
  initialState,
  type PlaybackState,
  pause,
  play,
  release,
  seek,
  takeControl,
  takeControls,
} from "./playback";
import type { Overrides } from "./takeover";

const KEYS = ["angle", "reveal", "guess"] as const;

type Action =
  | { readonly kind: "play" }
  | { readonly kind: "pause" }
  /** `keep: null` calls release without a keep list. */
  | { readonly kind: "release"; readonly keep: readonly string[] | null }
  | { readonly kind: "seek"; readonly t: number }
  | { readonly kind: "goTo"; readonly start: number; readonly still: number }
  | { readonly kind: "advance"; readonly seconds: number }
  | { readonly kind: "takeControl"; readonly key: string; readonly value: number }
  | { readonly kind: "takeControls"; readonly values: Overrides }
  /** `values: null` calls goOn without values. */
  | { readonly kind: "goOn"; readonly t: number; readonly values: Overrides | null };

const key = fc.constantFrom(...KEYS);

/**
 * Any number at all. anyNumber gives NaN or an infinity only one time in many
 * runs. Here they occur often, so that a property meets them in each run.
 */
const wildNumber = fc.oneof(
  anyNumber(),
  real(1000),
  fc.constantFrom(Number.NaN, Infinity, -Infinity),
);

/** Some keys with any numbers: also NaN and the infinities, and often 0. */
const anyValues: fc.Arbitrary<Overrides> = fc.dictionary(
  key,
  fc.oneof({ weight: 5, arbitrary: wildNumber }, { weight: 1, arbitrary: fc.constant(0) }),
);

/** A keep list: some of the keys, and sometimes a name that no override has. */
const keepList = fc.subarray([...KEYS, "other"]);

const action: fc.Arbitrary<Action> = fc.oneof(
  fc.constant({ kind: "play" } as const),
  fc.constant({ kind: "pause" } as const),
  fc.record({ kind: fc.constant("release" as const), keep: fc.option(keepList) }),
  fc.record({ kind: fc.constant("seek" as const), t: wildNumber }),
  fc.record({ kind: fc.constant("goTo" as const), start: wildNumber, still: wildNumber }),
  fc.record({ kind: fc.constant("advance" as const), seconds: wildNumber }),
  fc.record({
    kind: fc.constant("takeControl" as const),
    key,
    value: wildNumber,
  }),
  fc.record({ kind: fc.constant("takeControls" as const), values: anyValues }),
  fc.record({
    kind: fc.constant("goOn" as const),
    t: wildNumber,
    values: fc.option(anyValues),
  }),
);

const duration = between(0.1, 600);

/**
 * A value that the person has set. It is often 0: 0 is a value like any
 * other, for example the first option of a choice or the answer 0.
 */
const setValue = fc.oneof(
  { weight: 3, arbitrary: real(1000) },
  { weight: 1, arbitrary: fc.constant(0) },
);

/**
 * A valid state, made without the code under test. The state and its
 * overrides are frozen. So an action that changes its input fails.
 */
const anyState: fc.Arbitrary<PlaybackState> = fc
  .record({
    duration,
    part: fc.oneof(between(0, 1), fc.constantFrom(0, 1)),
    playing: fc.boolean(),
    overrides: fc.dictionary(key, setValue),
  })
  .map(({ duration: d, part, playing, overrides }) =>
    Object.freeze({ t: part * d, duration: d, playing, overrides: Object.freeze(overrides) }),
  );

/**
 * A time for goOn. "part" is a part of the duration: 0 is the start, 1 is the
 * end, and a time out of the range can occur. "any" is any number at all.
 */
const moment = fc.oneof(
  fc.record({
    from: fc.constant("part" as const),
    value: fc.oneof(between(-0.5, 1.5), fc.constantFrom(0, 1)),
  }),
  fc.record({ from: fc.constant("any" as const), value: wildNumber }),
);

function apply(state: PlaybackState, step: Action): PlaybackState {
  switch (step.kind) {
    case "play":
      return play(state);
    case "pause":
      return pause(state);
    case "release":
      return step.keep === null ? release(state) : release(state, step.keep);
    case "seek":
      return seek(state, step.t);
    case "goTo":
      return goTo(state, step);
    case "advance":
      return advance(state, step.seconds);
    case "takeControl":
      return takeControl(state, step.key, step.value);
    case "takeControls":
      return takeControls(state, step.values);
    case "goOn":
      return step.values === null ? goOn(state, step.t) : goOn(state, step.t, step.values);
  }
}

/** The finite values of a set of values, in a plain loop. */
function finiteOf(values: Overrides): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [name, value] of Object.entries(values)) {
    if (!Number.isNaN(value) && value !== Infinity && value !== -Infinity) {
      result[name] = value;
    }
  }
  return result;
}

/** The overrides after the person gives some values. A new value replaces the old value. */
function withValues(before: Overrides, values: Overrides): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [name, value] of Object.entries(before)) {
    result[name] = value;
  }
  for (const [name, value] of Object.entries(finiteOf(values))) {
    result[name] = value;
  }
  return result;
}

/** The time t, limited to the range from 0 to d. NaN counts as 0. */
function limited(t: number, d: number): number {
  if (Number.isNaN(t) || t < 0) {
    return 0;
  }
  return Math.min(t, d);
}

describe("playback", () => {
  test.prop([duration, anyNumber(), fc.array(action, { maxLength: 40 })])(
    "any sequence of actions keeps the state valid",
    (d, t0, actions) => {
      let state = initialState(d, t0);
      for (const step of actions) {
        state = apply(state, step);
        expect(state.duration).toBe(d);
        expect(state.t).toBeGreaterThanOrEqual(0);
        expect(state.t).toBeLessThanOrEqual(d);
        expect(typeof state.playing).toBe("boolean");
        // A run ends in the future, and a film that stands has no run.
        expect(state.until === undefined || (state.playing && state.t < state.until)).toBe(true);
        for (const override of Object.values(state.overrides)) {
          expect(Number.isFinite(override)).toBe(true);
        }
      }
    },
  );

  test.prop([duration, between(0, 1000)])(
    "time moves forward only while playing, and playback stops at the end",
    (d, seconds) => {
      const paused = initialState(d);
      expect(advance(paused, seconds)).toBe(paused);

      const moved = advance(play(paused), seconds);
      expect(moved.t).toBe(Math.min(seconds, d));
      expect(moved.playing).toBe(seconds < d);
    },
  );

  it("starts again from the beginning when play is pressed at the end", () => {
    const atEnd = seek(initialState(5), 5);
    expect(play(atEnd)).toMatchObject({ t: 0, playing: true });
    expect(play(seek(atEnd, 2))).toMatchObject({ t: 2, playing: true });
  });

  it("stops playback and remembers the value when the person takes control", () => {
    const playing = play(initialState(5));
    const taken = takeControl(playing, "angle", 1.5);
    expect(taken).toMatchObject({ playing: false, overrides: { angle: 1.5 } });
    expect(release(taken).overrides).toEqual({});
  });

  it("keeps playback running when the position changes", () => {
    const playing = play(initialState(5));
    expect(seek(playing, 2)).toMatchObject({ t: 2, playing: true });
    expect(seek(pause(playing), 2)).toMatchObject({ t: 2, playing: false });
  });

  it("keeps each controlled value, and release starts nothing", () => {
    const both = takeControl(takeControl(initialState(5, 2), "angle", 1), "scale", 2);
    expect(both.overrides).toEqual({ angle: 1, scale: 2 });
    expect(release(both)).toMatchObject({ t: 2, playing: false, overrides: {} });
  });

  it("returns the same state object when an action changes nothing", () => {
    const state = initialState(5, 2);
    expect(pause(state)).toBe(state);
    expect(seek(state, 2)).toBe(state);
    expect(release(state)).toBe(state);
    expect(takeControl(state, "angle", Number.NaN)).toBe(state);
    const started = play(state);
    expect(play(started)).toBe(started);
  });
});

describe("takeControls", () => {
  test.prop([anyState, anyValues])(
    "adds the finite values, ignores the others, and stops playback",
    (state, values) => {
      const next = takeControls(state, values);
      if (Object.keys(finiteOf(values)).length === 0) {
        // Nothing to set: the state is the same object, and playback does not stop.
        expect(next).toBe(state);
        return;
      }
      expect(next.overrides).toEqual(withValues(state.overrides, values));
      expect(next.playing).toBe(false);
      expect(next.t).toBe(state.t);
      expect(next.duration).toBe(state.duration);
    },
  );

  test.prop([anyState, key, wildNumber])(
    "takeControl sets one value in the same way",
    (state, name, value) => {
      const next = takeControl(state, name, value);
      if (Object.keys(finiteOf({ [name]: value })).length === 0) {
        expect(next).toBe(state);
        return;
      }
      expect(next.overrides).toEqual(withValues(state.overrides, { [name]: value }));
      expect(next.playing).toBe(false);
      expect(next.t).toBe(state.t);
      expect(next.duration).toBe(state.duration);
    },
  );

  it("sets some values in one action and replaces an old value", () => {
    const playing: PlaybackState = { t: 1, duration: 5, playing: true, overrides: { angle: 1 } };
    expect(takeControls(playing, { angle: 2, reveal: 0.5 })).toEqual({
      t: 1,
      duration: 5,
      playing: false,
      overrides: { angle: 2, reveal: 0.5 },
    });
  });

  it("ignores a value that is NaN or infinite and takes the others", () => {
    const playing: PlaybackState = { t: 1, duration: 5, playing: true, overrides: { angle: 1 } };
    const taken = takeControls(playing, {
      angle: Number.NaN,
      reveal: Infinity,
      scale: -Infinity,
      guess: 3,
    });
    expect(taken.overrides).toEqual({ angle: 1, guess: 3 });
    expect(taken.playing).toBe(false);
  });

  it("gives the same state and keeps playback running when no value is finite", () => {
    const playing: PlaybackState = { t: 1, duration: 5, playing: true, overrides: { angle: 1 } };
    expect(takeControls(playing, { angle: Number.NaN, reveal: Infinity })).toBe(playing);
    expect(takeControls(playing, { guess: -Infinity })).toBe(playing);
    expect(takeControls(playing, {})).toBe(playing);
    expect(takeControl(playing, "angle", Infinity)).toBe(playing);
    expect(takeControl(playing, "angle", -Infinity)).toBe(playing);
  });

  it("stops playback also when the value is the same as before", () => {
    const playing: PlaybackState = { t: 1, duration: 5, playing: true, overrides: { angle: 1 } };
    expect(takeControls(playing, { angle: 1 })).toEqual({ ...playing, playing: false });
    expect(takeControl(playing, "angle", 1)).toEqual({ ...playing, playing: false });
  });

  it("takes the value 0 like any other value", () => {
    const playing: PlaybackState = { t: 1, duration: 5, playing: true, overrides: { angle: 1 } };
    expect(takeControls(playing, { angle: 0, guess: 0 })).toEqual({
      t: 1,
      duration: 5,
      playing: false,
      overrides: { angle: 0, guess: 0 },
    });
    expect(takeControl(playing, "reveal", 0)).toEqual({
      t: 1,
      duration: 5,
      playing: false,
      overrides: { angle: 1, reveal: 0 },
    });
  });
});

describe("release", () => {
  test.prop([anyState, keepList])(
    "removes each override that is not in the keep list, and nothing else changes",
    (state, keep) => {
      const expected: Record<string, number> = {};
      let removed = 0;
      for (const [name, value] of Object.entries(state.overrides)) {
        if (keep.includes(name)) {
          expected[name] = value;
        } else {
          removed += 1;
        }
      }
      const next = release(state, keep);
      if (removed === 0) {
        expect(next).toBe(state);
        return;
      }
      expect(next.overrides).toEqual(expected);
      expect(next.t).toBe(state.t);
      expect(next.duration).toBe(state.duration);
      expect(next.playing).toBe(state.playing);
    },
  );

  test.prop([anyState])("without a keep list, removes all overrides", (state) => {
    const next = release(state);
    if (Object.keys(state.overrides).length === 0) {
      expect(next).toBe(state);
      return;
    }
    expect(next.overrides).toEqual({});
    expect(next.t).toBe(state.t);
    expect(next.duration).toBe(state.duration);
    expect(next.playing).toBe(state.playing);
  });

  it("keeps the named values and does not stop or start playback", () => {
    const overrides = { angle: 1, guess: 12, reveal: 0.5 };
    const playing: PlaybackState = { t: 2, duration: 5, playing: true, overrides };
    expect(release(playing, ["guess"])).toEqual({
      t: 2,
      duration: 5,
      playing: true,
      overrides: { guess: 12 },
    });
    const paused: PlaybackState = { ...playing, playing: false };
    expect(release(paused, ["reveal", "angle"])).toEqual({
      t: 2,
      duration: 5,
      playing: false,
      overrides: { angle: 1, reveal: 0.5 },
    });
  });

  it("gives the same state when the keep list names every override", () => {
    const state: PlaybackState = { t: 2, duration: 5, playing: true, overrides: { guess: 12 } };
    expect(release(state, ["guess"])).toBe(state);
    expect(release(state, ["angle", "guess"])).toBe(state);
  });

  it("removes all values when the keep list names none of them", () => {
    const state: PlaybackState = { t: 2, duration: 5, playing: false, overrides: { guess: 12 } };
    expect(release(state, ["angle"]).overrides).toEqual({});
    expect(release(state, []).overrides).toEqual({});
  });

  it("keeps a named value that is 0", () => {
    const overrides = { angle: 1, guess: 0, mode: 0 };
    const state: PlaybackState = { t: 2, duration: 5, playing: false, overrides };
    expect(release(state, ["guess", "mode"]).overrides).toEqual({ guess: 0, mode: 0 });
    // Nothing is removed here, so the state is the same object.
    const zero: PlaybackState = { t: 2, duration: 5, playing: false, overrides: { guess: 0 } };
    expect(release(zero, ["guess"])).toBe(zero);
  });

  it("keeps each named value, at any place in the keep list", () => {
    const overrides = { angle: 1, guess: 12, reveal: 0.5 };
    const state: PlaybackState = { t: 2, duration: 5, playing: false, overrides };
    expect(release(state, ["angle", "guess"]).overrides).toEqual({ angle: 1, guess: 12 });
    expect(release(state, ["guess", "angle"]).overrides).toEqual({ angle: 1, guess: 12 });
    expect(release(state, ["reveal", "other", "angle"]).overrides).toEqual({
      angle: 1,
      reveal: 0.5,
    });
  });

  it("keeps only a value with the exact name", () => {
    // Each name here is a part of another name.
    const overrides = { pick: 1, pickP: 2, pickPF: 3 };
    const state: PlaybackState = { t: 2, duration: 5, playing: false, overrides };
    expect(release(state, ["pickP"]).overrides).toEqual({ pickP: 2 });
    expect(release(state, ["pick"]).overrides).toEqual({ pick: 1 });
    expect(release(state, ["pickPF", "pick"]).overrides).toEqual({ pick: 1, pickPF: 3 });
    expect(release(state, ["pic", "pickPFX", "ickP"]).overrides).toEqual({});
  });
});

describe("goOn", () => {
  test.prop([anyState, moment, fc.option(anyValues)])(
    "goes to the time in the range, plays before the end, and adds the finite values",
    (state, at, values) => {
      const t = at.from === "part" ? at.value * state.duration : at.value;
      const next = values === null ? goOn(state, t) : goOn(state, t, values);
      const time = limited(t, state.duration);

      expectClose(next.t, time);
      expect(next.t).toBeGreaterThanOrEqual(0);
      expect(next.t).toBeLessThanOrEqual(state.duration);
      expect(next.playing).toBe(time < state.duration);
      expect(next.duration).toBe(state.duration);
      // The overrides from before stay.
      expect(next.overrides).toEqual(withValues(state.overrides, values ?? {}));
    },
  );

  it("starts playback from the time, with or without an answer", () => {
    const waiting: PlaybackState = { t: 4, duration: 20, playing: false, overrides: { look: 1 } };
    expect(goOn(waiting, 9)).toEqual({ t: 9, duration: 20, playing: true, overrides: { look: 1 } });
    expect(goOn(waiting, 9, { guess: 6 })).toEqual({
      t: 9,
      duration: 20,
      playing: true,
      overrides: { look: 1, guess: 6 },
    });
  });

  it("keeps playback running when it was running", () => {
    const playing: PlaybackState = { t: 4, duration: 20, playing: true, overrides: {} };
    expect(goOn(playing, 9, { guess: 6 })).toMatchObject({ t: 9, playing: true });
  });

  it("does not play at the end of the timeline", () => {
    const playing: PlaybackState = { t: 4, duration: 20, playing: true, overrides: {} };
    expect(goOn(playing, 20)).toMatchObject({ t: 20, playing: false });
    expect(goOn(playing, 25)).toMatchObject({ t: 20, playing: false });
    expect(goOn(playing, Infinity)).toMatchObject({ t: 20, playing: false });
  });

  it("limits the time to the timeline, and NaN counts as 0", () => {
    const waiting: PlaybackState = { t: 4, duration: 20, playing: false, overrides: {} };
    expect(goOn(waiting, -3)).toMatchObject({ t: 0, playing: true });
    expect(goOn(waiting, -Infinity)).toMatchObject({ t: 0, playing: true });
    expect(goOn(waiting, Number.NaN)).toMatchObject({ t: 0, playing: true });
  });

  it("replaces an old value and ignores a value that is not finite", () => {
    const waiting: PlaybackState = {
      t: 4,
      duration: 20,
      playing: false,
      overrides: { guess: 2, look: 1 },
    };
    const next = goOn(waiting, 9, { guess: 6, marks: Number.NaN, angle: Infinity });
    expect(next.overrides).toEqual({ guess: 6, look: 1 });
    expect(goOn(waiting, 9, { guess: Number.NaN }).overrides).toEqual({ guess: 2, look: 1 });
  });

  it("takes the answer 0, and goes to the time 0", () => {
    const waiting: PlaybackState = {
      t: 4,
      duration: 20,
      playing: false,
      overrides: { guess: 2, look: 1 },
    };
    expect(goOn(waiting, 9, { guess: 0 })).toEqual({
      t: 9,
      duration: 20,
      playing: true,
      overrides: { guess: 0, look: 1 },
    });
    expect(goOn(waiting, 0)).toEqual({ ...waiting, t: 0, playing: true });
  });
});

describe("goTo", () => {
  const step = { start: 3, still: 5 };
  const stands: PlaybackState = { t: 1, duration: 20, playing: false, overrides: { angle: 1 } };

  it("shows the first motion of the step if the film stood, and stands again after it", () => {
    const run = goTo(stands, step);
    expect(run).toMatchObject({ t: 3, playing: true, overrides: { angle: 1 } });
    expect(advance(run, 1.5)).toMatchObject({ t: 4.5, playing: true });
    expect(advance(run, 2)).toEqual({ ...stands, t: 5 });
    expect(advance(run, 9)).toEqual({ ...stands, t: 5 });
    // "Play" then runs to the end.
    expect(advance(play(advance(run, 9)), 9)).toMatchObject({ t: 14, playing: true });
  });

  it("goes on playing if the film played", () => {
    const next = goTo(play(stands), step);
    expect(next).toEqual({ ...stands, t: 3, playing: true });
    expect(advance(next, 9)).toMatchObject({ t: 12, playing: true });
  });

  it("starts a new run from a run, so that a person can press the button again at once", () => {
    const run = goTo(goTo(stands, step), { start: 8, still: 9 });
    expect(run).toMatchObject({ t: 8, playing: true });
    expect(advance(run, 9)).toEqual({ ...stands, t: 9 });
  });

  it("stands at once if the step has no motion, and at the end", () => {
    expect(goTo(stands, { start: 3, still: 3 })).toEqual({ ...stands, t: 3 });
    expect(goTo(stands, { start: 20, still: 20 })).toEqual({ ...stands, t: 20 });
    expect(goTo(goTo(stands, step), { start: 20, still: 20 })).toEqual({ ...stands, t: 20 });
  });

  it("ends the run if the person does something else", () => {
    const run = goTo(stands, step);
    expect(pause(run)).toEqual({ ...stands, t: 3 });
    expect(seek(run, 12)).toEqual({ ...stands, t: 12 });
    expect(takeControl(run, "angle", 2)).toEqual({ ...stands, t: 3, overrides: { angle: 2 } });
    // The answer to a question lets the scene play on.
    expect(advance(goOn(run, 12), 5)).toMatchObject({ t: 17, playing: true });
  });
});
