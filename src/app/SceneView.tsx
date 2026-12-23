import { stampOf } from "../player/stamp";
import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import { FrameProbe } from "../stage/FrameProbe";

interface SceneViewProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
}

/**
 * The picture of the scene for the current player state. It lives inside the
 * stage and reads the state there, so that the 3D scene updates in one step.
 */
export function SceneView({ scene, store }: SceneViewProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);
  return (
    <>
      {scene.frame(t, overrides).view}
      <FrameProbe stamp={stampOf(t, overrides)} />
    </>
  );
}
