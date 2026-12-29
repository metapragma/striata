import { useEffect, useState } from "react";
import { findEntry, loadScene, manifest, type SceneEntry } from "../scenes/manifest";
import type { Scene } from "../scenes/types";
import { type Link, parseLink, sceneHref } from "./link";
import type { ScenePlayer } from "./ScenePlayer";

/** The address of the page selects what the app shows. See `link.ts`. */
export function App() {
  const [link] = useState(() => parseLink(window.location.search));

  if (link.sceneId === null) {
    return <SceneIndex />;
  }
  const entry = findEntry(link.sceneId);
  if (entry === undefined) {
    return (
      <Page title="Scene not found">
        <p className="message" role="alert">
          There is no scene with the id "{link.sceneId}".
        </p>
        <a href="./">All scenes</a>
      </Page>
    );
  }
  return <SceneLoader entry={entry} link={link} />;
}

function SceneIndex() {
  return (
    <Page title="Scenes">
      <ul className="scene-list">
        {manifest.map((entry) => (
          <li key={entry.id}>
            <a href={sceneHref(entry.id)} data-scene-id={entry.id}>
              {entry.title}
            </a>
          </li>
        ))}
      </ul>
    </Page>
  );
}

type Loaded =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly scene: Scene; readonly Player: typeof ScenePlayer }
  | { readonly status: "failed"; readonly reason: string };

/**
 * Loads the code of one scene on demand, together with the player and the 3D
 * libraries. The scene list itself needs none of them.
 */
function SceneLoader({ entry, link }: { readonly entry: SceneEntry; readonly link: Link }) {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });

  useEffect(() => {
    let current = true;
    Promise.all([loadScene(entry), import("./ScenePlayer")]).then(
      ([scene, player]) => {
        if (current) {
          setLoaded({ status: "ready", scene, Player: player.ScenePlayer });
        }
      },
      (error: unknown) => {
        if (current) {
          setLoaded({
            status: "failed",
            reason: error instanceof Error ? error.message : String(error),
          });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [entry]);

  if (loaded.status === "ready") {
    return <loaded.Player scene={loaded.scene} link={link} />;
  }
  return (
    <Page title={entry.title}>
      {loaded.status === "loading" ? (
        <p className="muted">Loading the scene.</p>
      ) : (
        <p className="message" role="alert">
          The scene did not load. {loaded.reason}
        </p>
      )}
    </Page>
  );
}

/** In place of a blank page, if a part of the app throws an error. */
export function ErrorPage({ message }: { readonly message: string }) {
  return (
    <Page title="Something went wrong">
      <p className="message" role="alert">
        {message}
      </p>
      <a href="./">All scenes</a>
    </Page>
  );
}

function Page({ title, children }: { readonly title: string; readonly children: React.ReactNode }) {
  return (
    <main className="page">
      <header className="page-header">
        <h1>{title}</h1>
      </header>
      {children}
    </main>
  );
}
