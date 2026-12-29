import { useEffect } from "react";
import { type PlayerStore, usePlayer } from "./store";

/** A hidden tab stops animation frames. This limit prevents a jump when it returns. */
const MAX_STEP_SECONDS = 0.1;

/**
 * Moves the player time forward with the display's frames while the player is
 * playing. This is the only place where the real clock enters the app.
 */
export function useClock(store: PlayerStore): void {
  const playing = usePlayer(store, (player) => player.playing);

  useEffect(() => {
    if (!playing) {
      return;
    }
    let handle = 0;
    let previous: number | null = null;
    const tick = (now: number): void => {
      const seconds = previous === null ? 0 : Math.min((now - previous) / 1000, MAX_STEP_SECONDS);
      previous = now;
      store.getState().advance(seconds);
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [playing, store]);
}
