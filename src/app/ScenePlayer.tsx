import { useEffect, useState } from "react";
import { createPlayerStore, type PlayerStore } from "../player/store";
import { useClock } from "../player/useClock";
import type { Scene } from "../scenes/types";
import { Stage } from "../stage/Stage";
import { progressStore } from "../storage/progress";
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
    createPlayerStore(scene.duration, startTime(scene, link), link.overrides),
  );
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
      <Stage>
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

/** Milliseconds without a change of time before the position is saved. */
const SAVE_DELAY_MS = 500;

/**
 * Opens the scene where the person stopped, and saves the position when it
 * rests. A link that names a moment has priority, so nothing is restored then.
 */
function useSavedProgress(sceneId: string, store: PlayerStore, restore: boolean): void {
  useEffect(() => {
    const progress = progressStore();
    let current = true;
    let touched = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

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
      clearTimeout(timer);
      timer = setTimeout(() => {
        progress.save(sceneId, { t: state.t }).catch(() => undefined);
      }, SAVE_DELAY_MS);
    });

    return () => {
      current = false;
      unsubscribe();
      clearTimeout(timer);
    };
  }, [sceneId, store, restore]);
}
