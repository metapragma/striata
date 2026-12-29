/**
 * Holds the player state. All behavior is in `src/timeline/playback.ts`. This file is
 * the only place that knows the state library.
 */
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import {
  advance,
  initialState,
  type PlaybackState,
  pause,
  play,
  release,
  seek,
  takeControl,
} from "../timeline/playback";
import type { Overrides } from "../timeline/takeover";

export interface PlayerActions {
  play(): void;
  pause(): void;
  toggle(): void;
  seek(t: number): void;
  advance(seconds: number): void;
  takeControl(key: string, value: number): void;
  release(): void;
}

export type Player = PlaybackState & PlayerActions;
export type PlayerStore = StoreApi<Player>;

export function createPlayerStore(duration: number, t = 0, overrides: Overrides = {}): PlayerStore {
  return createStore<Player>()((set) => ({
    ...initialState(duration, t, overrides),
    play: () => set(play),
    pause: () => set(pause),
    toggle: () => set((state) => (state.playing ? pause(state) : play(state))),
    seek: (time) => set((state) => seek(state, time)),
    advance: (seconds) => set((state) => advance(state, seconds)),
    takeControl: (key, value) => set((state) => takeControl(state, key, value)),
    release: () => set(release),
  }));
}

/** Reads one value from a player store and re-renders when that value changes. */
export function usePlayer<T>(store: PlayerStore, selector: (player: Player) => T): T {
  return useStore(store, selector);
}
