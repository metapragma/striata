import { useEffect, useState } from "react";
import { createPlayerStore, type PlayerStore, usePlayer } from "../player/store";
import { useClock } from "../player/useClock";
import type { Scene } from "../scenes/types";
import { Stage } from "../stage/Stage";
import { progressStore } from "../storage/progress";
import type { Overrides } from "../timeline/takeover";
import { Controls } from "../ui/Controls";
import { Narration } from "../ui/Narration";
import { Transport } from "../ui/Transport";
import type { Link } from "./link";
import { SceneView } from "./SceneView";

interface ScenePlayerProps {
  readonly scene: Scene;
  readonly link: Link;
}

/**
 * Shows one scene: the picture, the words, the playback controls and the
 * sliders. Everything that changes on the page comes from
 * `scene.frame(t, overrides)`.
 */
export function ScenePlayer({ scene, link }: ScenePlayerProps) {
  const [store] = useState(() =>
    createPlayerStore(scene.duration, startTime(scene, link), controlled(scene, link.overrides)),
  );
  const playing = usePlayer(store, (player) => player.playing);
  useClock(store);
  useSavedProgress(scene.id, store, link.t === null && link.stepId === null);

  // This component does not read the time. Each part below reads what it needs,
  // so that only those parts update while the scene plays.
  return (
    <main className="page" data-scene-id={scene.id}>
      <header className="page-header">
        <h1>{scene.title}</h1>
        <a href="./">All scenes</a>
      </header>
      {scene.source !== null && (
        <p className="muted">
          Source: {scene.source.book}, chapter {scene.source.chapter}
          {scene.source.pages !== undefined &&
            `, pages ${scene.source.pages[0]} to ${scene.source.pages[1]}`}
        </p>
      )}
      <Stage animating={playing}>
        <SceneView scene={scene} store={store} />
      </Stage>
      <Narration scene={scene} store={store} />
      <Transport scene={scene} store={store} />
      <Controls scene={scene} store={store} />
    </main>
  );
}

/** A time in the link wins. Then a step in the link. Then the start. */
function startTime(scene: Scene, link: Link): number {
  if (link.t !== null) {
    return link.t;
  }
  return scene.steps.find((step) => step.id === link.stepId)?.start ?? 0;
}

/**
 * Keeps only the values for parameters that the scene lets a person control.
 * A link can name any parameter, and the scene ignores the others.
 */
function controlled(scene: Scene, overrides: Overrides): Overrides {
  const keys = new Set(scene.controls.map((control) => control.key));
  return Object.fromEntries(Object.entries(overrides).filter(([key]) => keys.has(key)));
}

/** The longest time in milliseconds between a change of position and its save. */
const SAVE_DELAY_MS = 500;

/**
 * Opens the scene where the person stopped, and saves the position while it
 * changes and when the person leaves. A link that names a moment has priority,
 * so nothing is restored then.
 */
function useSavedProgress(sceneId: string, store: PlayerStore, restore: boolean): void {
  useEffect(() => {
    const progress = progressStore();
    let current = true;
    let touched = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending: number | null = null;

    const flush = () => {
      clearTimeout(timer);
      timer = undefined;
      if (pending !== null) {
        progress.save(sceneId, { t: pending }).catch(() => undefined);
        pending = null;
      }
    };

    if (restore) {
      progress.load(sceneId).then(
        (saved) => {
          // The person can start to use the player before the saved position arrives.
          if (current && !touched && saved !== null) {
            store.getState().seek(saved.t);
          }
        },
        () => undefined,
      );
    }

    const unsubscribe = store.subscribe((state, previous) => {
      if (state.t === previous.t) {
        return;
      }
      touched = true;
      pending = state.t;
      // One save for each interval, also while the scene plays.
      timer ??= setTimeout(flush, SAVE_DELAY_MS);
    });
    // The person closes the page or follows a link: save the last position now.
    window.addEventListener("pagehide", flush);

    return () => {
      current = false;
      unsubscribe();
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [sceneId, store, restore]);
}
