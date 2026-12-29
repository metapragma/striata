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
    const answers = scene.controls.filter(({ kind }) => kind === "answer").map(({ key }) => key);
    /** The controls that a click can set now. A click can give an answer only while the scene asks for it. */
    const offeredNow = (): readonly string[] => {
      const { t: now, overrides: own } = store.getState();
      const { controls, question } = scene.frame(now, own);
      return controls.filter((key) => !answers.includes(key) || key === question?.key);
    };
    const drop = (keys: readonly string[]): void => {
      const { overrides: own, keepOnly } = store.getState();
      keepOnly(Object.keys(own).filter((key) => !keys.includes(key)));
    };
    return {
      set(values) {
        const { t: now, overrides: own, goOn } = store.getState();
        const { question } = scene.frame(now, own);
        const offered = offeredNow();
        const directed = scene.frame(now, NONE).params;
        const allowed = Object.entries(values).filter(([key]) => offered.includes(key));
        // The scene asks for one of these values, so the click is the answer.
        if (allowed.some(([key]) => key === question?.key)) {
          goOn(question?.resumeAt ?? now, Object.fromEntries(allowed));
          return;
        }
        // The values of one click belong together. If the steps give all of them too, they are no control of the person.
        if (allowed.some(([key, value]) => directed[key] !== value)) {
          store.getState().takeControls(Object.fromEntries(allowed));
        } else {
          drop(allowed.map(([key]) => key));
        }
      },
      giveBack(keys) {
        const { overrides: own } = store.getState();
        const held = keys.some((key) => Object.hasOwn(own, key));
        drop(keys);
        return held;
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
