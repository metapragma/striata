import { useEffect, useState } from "react";
import { createPlayerStore, type Player, type PlayerStore, usePlayer } from "../player/store";
import { useClock } from "../player/useClock";
import type { Scene } from "../scenes/types";
import { Stage } from "../stage/Stage";
import { progressStore } from "../storage/progress";
import type { Overrides } from "../timeline/takeover";
import { Controls } from "../ui/Controls";
import { Narration } from "../ui/Narration";
import { Transport } from "../ui/Transport";
import type { Link } from "./link";
import { PictureWords } from "./PictureWords";
import { SceneOverlay } from "./SceneOverlay";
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
    createPlayerStore(
      scene.duration,
      startTime(scene, link),
      controlled(scene, link.overrides),
      scene.kept,
    ),
  );
  const playing = usePlayer(store, (player) => player.playing);
  useClock(store);
  useSavedProgress(scene, store, link);
  useOfferedControlsOnly(scene, store);

  // This component does not read the time. Each part below reads what it needs,
  // so that only those parts update while the scene plays.
  return (
    <main
      className="page player"
      data-scene-id={scene.id}
      data-caption={scene.stage.caption ?? "words"}
      data-more={scene.more}
      data-controls={scene.controls.length - scene.kept.length}
    >
      <header className="page-header">
        <h1>{scene.title}</h1>
        <a href="./">All scenes</a>
      </header>
      <div className="player-picture">
        <Stage
          animating={playing}
          frame={scene.stage.frame}
          camera={scene.stage.camera}
          tall={scene.stage.tall ?? false}
          overlay={
            <>
              <SceneOverlay scene={scene} store={store} />
              <PictureWords scene={scene} store={store} />
            </>
          }
        >
          {scene.canvas ? <SceneView scene={scene} store={store} /> : null}
        </Stage>
        <Transport scene={scene} store={store} />
      </div>
      <div className="player-words">
        <Narration scene={scene} store={store} />
        <Controls scene={scene} store={store} />
      </div>
      {/* On a phone, the link of the header is here, because the title is below the words. */}
      <a className="phone-only" href="./">
        All scenes
      </a>
      {scene.source !== null && (
        <p className="source muted">
          Source: {scene.source.book}, chapter {scene.source.chapter}
          {scene.source.pages !== undefined &&
            `, pages ${scene.source.pages[0]} to ${scene.source.pages[1]}`}
        </p>
      )}
    </main>
  );
}

/**
 * A value of the person counts only in the steps that offer its control. When
 * the time moves to a step that does not offer it, the value is dropped, so
 * that it does not come back by surprise in a later step.
 */
function useOfferedControlsOnly(scene: Scene, store: PlayerStore): void {
  useEffect(() => {
    const drop = (state: Player) => state.keepOnly(scene.frame(state.t, state.overrides).controls);
    drop(store.getState());
    return store.subscribe(drop);
  }, [scene, store]);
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
function useSavedProgress(scene: Scene, store: PlayerStore, link: Link): void {
  const sceneId = scene.id;
  const restore = link.t === null && link.stepId === null;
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
            // The values of the link were given for the moment that opens. The start
            // of the scene dropped the values that it does not offer, so they are set again.
            const values = controlled(scene, link.overrides);
            if (Object.keys(values).length > 0) {
              store.getState().takeControls(values);
            }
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
  }, [scene, sceneId, store, restore, link]);
}
