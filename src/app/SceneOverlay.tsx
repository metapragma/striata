import { useMemo } from "react";
import { stampOf } from "../player/stamp";
import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import { PageProbe } from "../stage/FrameProbe";
import type { Overrides } from "../timeline/takeover";
import { type ControlChannel, ControlContext } from "../ui/control";

interface SceneOverlayProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
}

const NONE: Overrides = {};

/**
 * The page elements that lie on the picture, for the current player state.
 * They can give values of the person to the player through the control
 * channel. A value counts only if the scene offers its control at that moment.
 */
export function SceneOverlay({ scene, store }: SceneOverlayProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);

  const channel = useMemo((): ControlChannel => {
    const offeredNow = (): readonly string[] => {
      const state = store.getState();
      return scene.frame(state.t, state.overrides).controls;
    };
    return {
      set(values) {
        const offered = offeredNow();
        const { t: now, takeControls, keepOnly } = store.getState();
        const directed = scene.frame(now, NONE).params;
        const allowed = Object.entries(values).filter(([key]) => offered.includes(key));
        // A value that the steps give too is no control of the person, for example after a second click.
        const own = allowed.filter(([key, value]) => directed[key] !== value);
        if (own.length > 0) {
          takeControls(Object.fromEntries(own));
        }
        const dropped = allowed.filter((entry) => !own.includes(entry)).map(([key]) => key);
        keepOnly(Object.keys(store.getState().overrides).filter((key) => !dropped.includes(key)));
      },
      offers: (key) => offeredNow().includes(key),
    };
  }, [scene, store]);

  return (
    <ControlContext value={channel}>
      {scene.frame(t, overrides).overlay}
      {!scene.canvas && <PageProbe stamp={stampOf(t, overrides)} />}
    </ControlContext>
  );
}
