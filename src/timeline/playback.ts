/**
 * The state of playback and every change that it allows, as pure functions.
 * The store in `src/player/store.ts` only holds this state and calls these
 * functions, so the state library can be replaced without a change to the
 * behavior.
 *
 * Pure: no graphics, no DOM, no clock. The caller supplies the seconds.
 */
import type { Overrides } from "./takeover";

export interface PlaybackState {
  /** Seconds from the start of the timeline. Always from 0 to `duration`. */
  readonly t: number;
  /** Seconds. */
  readonly duration: number;
  readonly playing: boolean;
  /** A run to this time, where playback stops. Without it, playback runs to the end. */
  readonly until?: number | undefined;
  /** Values that the person controls. Empty: the timeline directs everything. */
  readonly overrides: Overrides;
}

export function initialState(duration: number, t = 0, overrides: Overrides = {}): PlaybackState {
  return { t: clamp(t, duration), duration, playing: false, overrides };
}

/** Starts playback. At the end of the timeline, playback starts again from 0. */
export function play(state: PlaybackState): PlaybackState {
  if (state.playing) {
    return state;
  }
  return { ...state, playing: true, t: state.t >= state.duration ? 0 : state.t };
}

export function pause(state: PlaybackState): PlaybackState {
  return state.playing ? { ...state, playing: false, until: undefined } : state;
}

/** Moves to a time. Playback continues if it was running to the end. A run to a time before it stops. */
export function seek(state: PlaybackState, t: number): PlaybackState {
  const next = clamp(t, state.duration);
  if (next === state.t) {
    return state;
  }
  return { ...(state.until === undefined ? state : pause(state)), t: next };
}

/** A place in the scene to which a button goes. */
export interface Stop {
  /** Seconds. */
  readonly start: number;
  /** The first time from `start` at which the picture can stand still. */
  readonly still: number;
}

/**
 * The person goes to a step. Playback continues if it was running. If the film stood, it shows the
 * first motion of the step and stands again. So a person never stands in the middle of a motion.
 */
export function goTo(state: PlaybackState, { start, still }: Stop): PlaybackState {
  if (state.playing && state.until === undefined) {
    return seek(state, start);
  }
  const [t, until] = [clamp(start, state.duration), clamp(still, state.duration)];
  return t < until
    ? { ...state, t, playing: true, until }
    : { ...state, t, playing: false, until: undefined };
}

/** Moves the time forward while playing. Playback stops at the end, or at the end of a run. */
export function advance(state: PlaybackState, seconds: number): PlaybackState {
  if (!state.playing || !(seconds > 0)) {
    return state;
  }
  const { until = state.duration } = state;
  const t = Math.min(state.t + seconds, until);
  return t < until ? { ...state, t } : { ...state, t, playing: false, until: undefined };
}

/** The person sets a value. Playback stops, so that the person can explore. */
export function takeControl(state: PlaybackState, key: string, value: number): PlaybackState {
  return takeControls(state, { [key]: value });
}

/**
 * The person sets some values in one action. Playback stops. A value that is
 * not a finite number is ignored.
 */
export function takeControls(state: PlaybackState, values: Overrides): PlaybackState {
  const overrides = merge(state.overrides, values);
  return overrides === state.overrides
    ? state
    : { ...state, playing: false, until: undefined, overrides };
}

/**
 * Gives values back to the timeline. The values with a name in `keep` stay
 * with the person. Without `keep`, the timeline directs everything again.
 */
export function release(state: PlaybackState, keep: readonly string[] = []): PlaybackState {
  const kept = Object.entries(state.overrides).filter(([key]) => keep.includes(key));
  if (kept.length === Object.keys(state.overrides).length) {
    return state;
  }
  return { ...state, overrides: Object.fromEntries(kept) };
}

/**
 * The scene waited for the person, and now it goes on from the time t. The
 * person can give an answer in `values`. An answer does not stop playback.
 */
export function goOn(state: PlaybackState, t: number, values: Overrides = {}): PlaybackState {
  const next = clamp(t, state.duration);
  return {
    ...state,
    t: next,
    playing: next < state.duration,
    until: undefined,
    overrides: merge(state.overrides, values),
  };
}

/** Adds the finite values to the overrides. Returns the same object if there is none. */
function merge(overrides: Overrides, values: Overrides): Overrides {
  const finite = Object.entries(values).filter(([, value]) => Number.isFinite(value));
  return finite.length === 0 ? overrides : { ...overrides, ...Object.fromEntries(finite) };
}

function clamp(t: number, duration: number): number {
  if (Number.isNaN(t)) {
    return 0;
  }
  return Math.min(Math.max(t, 0), duration);
}
