/**
 * Holds the player state. All behavior is in `src/timeline/playback.ts`. This file is
 * the only place that knows the state library.
 */
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import {
  advance,
  goOn,
  goTo,
  initialState,
  type PlaybackState,
  pause,
  play,
  release,
  type Stop,
  seek,
  takeControls,
} from "../timeline/playback";
import type { Overrides } from "../timeline/takeover";

export interface PlayerActions {
  play(): void;
  pause(): void;
  toggle(): void;
  seek(t: number): void;
  /** Goes to a step. If the film stood, it shows the first motion of the step and stands again. */
  goTo(stop: Stop): void;
  advance(seconds: number): void;
  takeControl(key: string, value: number): void;
  /** Sets some values in one action. */
  takeControls(values: Overrides): void;
  /** Gives control back. An answer of the person stays. */
  release(): void;
  /** Drops the person's values whose names are not in the list. */
  keepOnly(keys: readonly string[]): void;
  /** The scene goes on from a time, with or without an answer of the person. */
  goOn(t: number, values?: Overrides): void;
}

export type Player = PlaybackState & PlayerActions;
export type PlayerStore = StoreApi<Player>;

/**
 * `sticky` are the names of the values that are answers of the person. They
 * stay when the person gives control back.
 */
export function createPlayerStore(
  duration: number,
  t = 0,
  overrides: Overrides = {},
  sticky: readonly string[] = [],
): PlayerStore {
  return createStore<Player>()((set) => ({
    ...initialState(duration, t, overrides),
    play: () => set(play),
    pause: () => set(pause),
    toggle: () => set((state) => (state.playing ? pause(state) : play(state))),
    seek: (time) => set((state) => seek(state, time)),
    goTo: (stop) => set((state) => goTo(state, stop)),
    advance: (seconds) => set((state) => advance(state, seconds)),
    takeControl: (key, value) => set((state) => takeControls(state, { [key]: value })),
    takeControls: (values) => set((state) => takeControls(state, values)),
    release: () => set((state) => release(state, sticky)),
    keepOnly: (keys) => set((state) => release(state, keys)),
    goOn: (time, values) => set((state) => goOn(state, time, values)),
  }));
}

/** Reads one value from a player store and re-renders when that value changes. */
export function usePlayer<T>(store: PlayerStore, selector: (player: Player) => T): T {
  return useStore(store, selector);
}
