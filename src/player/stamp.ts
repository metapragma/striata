import type { Overrides } from "../timeline/takeover";

/**
 * A text that identifies one state of the player. The page and the 3D scene
 * each publish the stamp of the state that they show, so that a test can tell
 * when the two agree. See `FrameProbe`.
 */
export function stampOf(t: number, overrides: Overrides): string {
  return JSON.stringify([t, overrides]);
}
