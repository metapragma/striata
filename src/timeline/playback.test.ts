import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { anyNumber, between } from "../test/arbitraries";
import {
  advance,
  initialState,
  type PlaybackState,
  pause,
  play,
  release,
  seek,
  takeControl,
} from "./playback";

type Action =
  | { readonly kind: "play" }
  | { readonly kind: "pause" }
  | { readonly kind: "release" }
  | { readonly kind: "seek"; readonly t: number }
  | { readonly kind: "advance"; readonly seconds: number }
  | { readonly kind: "takeControl"; readonly key: string; readonly value: number };

const action: fc.Arbitrary<Action> = fc.oneof(
  fc.constant({ kind: "play" } as const),
  fc.constant({ kind: "pause" } as const),
  fc.constant({ kind: "release" } as const),
  fc.record({ kind: fc.constant("seek" as const), t: anyNumber() }),
  fc.record({ kind: fc.constant("advance" as const), seconds: anyNumber() }),
  fc.record({
    kind: fc.constant("takeControl" as const),
    key: fc.constantFrom("angle", "reveal"),
    value: anyNumber(),
  }),
);

const duration = between(0.1, 600);

function apply(state: PlaybackState, step: Action): PlaybackState {
  switch (step.kind) {
    case "play":
      return play(state);
    case "pause":
      return pause(state);
    case "release":
      return release(state);
    case "seek":
      return seek(state, step.t);
    case "advance":
      return advance(state, step.seconds);
    case "takeControl":
      return takeControl(state, step.key, step.value);
  }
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
