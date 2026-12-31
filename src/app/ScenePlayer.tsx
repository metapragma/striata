import { Fragment, useEffect, useState } from "react";
import { createPlayerStore, type Player, type PlayerStore, usePlayer } from "../player/store";
import { useClock } from "../player/useClock";
import type { Way } from "../scenes/path";
import { sourceText } from "../scenes/source";
import type { Scene, SceneListing } from "../scenes/types";
import { Stage } from "../stage/Stage";
import { progressStore } from "../storage/progress";
import type { Overrides } from "../timeline/takeover";
import { Controls } from "../ui/Controls";
import { Narration } from "../ui/Narration";
import { Transport } from "../ui/Transport";
import { type Link, sceneHref, startHref } from "./link";
import { PictureWords } from "./PictureWords";
import { SceneCard } from "./SceneCard";
import { SceneOverlay } from "./SceneOverlay";
import { SceneView } from "./SceneView";

interface ScenePlayerProps {
  readonly scene: Scene;
  readonly link: Link;
  /** The scenes before and after this one. */
  readonly way: Way<SceneListing>;
}

/**
 * Shows one scene: the picture, the words, the playback controls and the
 * sliders. Everything that changes on the page comes from
 * `scene.frame(t, overrides)`.
 */
export function ScenePlayer({ scene, link, way: { before, next } }: ScenePlayerProps) {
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
        <OtherScenes before={before} />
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
        <Transport
          scene={scene}
          store={store}
          after={
            next === null
              ? { name: "All scenes", href: startHref }
              : { name: "Next scene", href: sceneHref(next.id), title: next.title }
          }
        />
      </div>
      <div className="player-words">
        <Narration
          scene={scene}
          store={store}
          before={before.length > 0 && <SeeFirst scenes={before} />}
          after={next !== null && <SceneLinks words="Next scene" scenes={[next]} />}
        />
        <Controls scene={scene} store={store} />
        {next !== null && <NextScene scene={next} store={store} />}
      </div>
      {/* On a phone, the links of the header are here, because the title is below the words. */}
      <div className="phone-only">
        <OtherScenes before={before} />
      </div>
      {scene.sources.length > 0 && (
        <div className="source muted">
          {scene.sources.map(sourceText).map((text) => (
            <p key={text}>Source: {text}</p>
          ))}
        </div>
      )}
    </main>
  );
}

function OtherScenes({ before }: { readonly before: readonly SceneListing[] }) {
  return (
    <nav className="other-scenes" aria-label="Other scenes">
      {before.length > 0 && <SeeFirst scenes={before} />}
      <a href={startHref}>All scenes</a>
    </nav>
  );
}

function SeeFirst({ scenes }: { readonly scenes: readonly SceneListing[] }) {
  return <SceneLinks words="See first" scenes={scenes} />;
}

interface SceneLinksProps {
  readonly words: string;
  readonly scenes: readonly SceneListing[];
}

function SceneLinks({ words, scenes }: SceneLinksProps) {
  return (
    <span className="scene-links">
      {words}:{" "}
      {scenes.map(({ id, title }, index) => (
        <Fragment key={id}>
          {index > 0 && ", "}
          <a href={sceneHref(id)}>{title}</a>
        </Fragment>
      ))}
    </span>
  );
}

/** At the end of a scene: the scene that follows it in the book. */
function NextScene({
  scene,
  store,
}: {
  readonly scene: SceneListing;
  readonly store: PlayerStore;
}) {
  const atEnd = usePlayer(store, ({ t, duration }) => t >= duration);
  return atEnd ? (
    <section className="next-scene" aria-label="Next scene">
      <h2 className="muted">Next scene</h2>
      <SceneCard scene={scene} />
    </section>
  ) : null;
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

/** A time in the link wins. Then a step in the link, with its first motion done. Then the start. */
function startTime(scene: Scene, link: Link): number {
  if (link.t !== null) {
    return link.t;
  }
  return scene.steps.find((step) => step.id === link.stepId)?.still ?? 0;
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
 * changes and when the person leaves. A finished scene starts again, and it stays a
 * seen scene. A link that names a moment has priority, so the position is not restored then.
 */
function useSavedProgress(scene: Scene, store: PlayerStore, link: Link): void {
  const sceneId = scene.id;
  const restore = link.t === null && link.stepId === null;
  useEffect(() => {
    const progress = progressStore();
    let current = true;
    let touched = false;
    let seen = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending: number | null = null;

    const flush = () => {
      clearTimeout(timer);
      timer = undefined;
      if (pending !== null) {
        progress.save(sceneId, { t: pending, seen }).catch(() => undefined);
        pending = null;
      }
    };

    progress.load(sceneId).then(
      (saved) => {
        seen ||= saved?.seen ?? false;
        // The person can start to use the player before the saved position arrives.
        if (restore && current && !touched && saved !== null && saved.t < scene.duration) {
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

    const unsubscribe = store.subscribe((state, previous) => {
      if (state.t === previous.t) {
        return;
      }
      touched = true;
      pending = state.t;
      seen ||= state.t >= state.duration;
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
