import { useMemo } from "react";
import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import { type ControlChannel, ControlContext } from "../ui/control";

interface SceneOverlayProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
}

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
        const allowed = Object.entries(values).filter(([key]) => offered.includes(key));
        if (allowed.length > 0) {
          store.getState().takeControls(Object.fromEntries(allowed));
        }
      },
      offers: (key) => offeredNow().includes(key),
    };
  }, [scene, store]);

  const { overlay } = scene.frame(t, overrides);
  if (overlay === null) {
    return null;
  }
  return <ControlContext value={channel}>{overlay}</ControlContext>;
}
