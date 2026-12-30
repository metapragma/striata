import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { findEntry, loadScene, manifest, type SceneEntry } from "../scenes/manifest";
import { type Way, wayOf } from "../scenes/path";
import type { Scene } from "../scenes/types";
import { type Link, parseLink, startHref } from "./link";
import type { ScenePlayer } from "./ScenePlayer";
import { StartPage } from "./StartPage";

const APP_NAME = "striata";

/** A link in the app changes only the end of the address, so the page does not load again. */
function onNewAddress(tell: () => void): () => void {
  window.addEventListener("hashchange", tell);
  return () => window.removeEventListener("hashchange", tell);
}

/** The address of the page selects what the app shows. See `link.ts`. */
export function App() {
  const address = useSyncExternalStore(
    onNewAddress,
    () => window.location.search + window.location.hash,
  );
  const { sceneId } = parseLink(address);
  const entry = sceneId === null ? undefined : findEntry(sceneId);
  const view = useRef<HTMLDivElement>(null);
  useNewView(view, address);

  useEffect(() => {
    document.title = entry === undefined ? APP_NAME : `${entry.title} · ${APP_NAME}`;
  }, [entry]);

  return (
    <div className="view" ref={view} tabIndex={-1}>
      {sceneId === null ? (
        <StartPage entries={manifest} />
      ) : entry === undefined ? (
        <Page title="Scene not found">
          <p className="message" role="alert">
            There is no scene with the id "{sceneId}".
          </p>
          <a href={startHref}>All scenes</a>
        </Page>
      ) : (
        // Each address starts a new player.
        <SceneLoader key={address} entry={entry} address={address} />
      )}
    </div>
  );
}

/**
 * A browser starts at the top of a new page. A new address of this app is not a new
 * page, so the app does the same itself. On the start page, the person goes on at the
 * scene that they came from.
 */
function useNewView(view: React.RefObject<HTMLElement | null>, address: string): void {
  const last = useRef(address);
  useEffect(() => {
    if (last.current === address) {
      return;
    }
    const from = parseLink(last.current).sceneId;
    last.current = address;
    window.scrollTo(0, 0);
    view.current?.focus({ preventScroll: true });
    if (parseLink(address).sceneId === null) {
      const links = view.current?.querySelectorAll<HTMLElement>("a[data-scene-id]") ?? [];
      [...links].find(({ dataset }) => dataset.sceneId === from)?.focus();
    }
  }, [view, address]);
}

type Loaded =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly scene: Scene; readonly Player: typeof ScenePlayer }
  | { readonly status: "failed"; readonly reason: string };

interface SceneLoaderProps {
  readonly entry: SceneEntry;
  readonly address: string;
}

/**
 * Loads the code of one scene on demand, together with the player and the 3D
 * libraries. The start page itself needs none of them.
 */
function SceneLoader({ entry, address }: SceneLoaderProps) {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  const [link] = useState<Link>(() => parseLink(address));
  const [way] = useState<Way<SceneEntry>>(() => wayOf(entry, manifest));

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
    return <loaded.Player scene={loaded.scene} link={link} way={way} />;
  }
  if (loaded.status === "loading") {
    return (
      <Page title={entry.title} soft>
        <p className="muted">Loading the scene.</p>
      </Page>
    );
  }
  return (
    <Page title={entry.title}>
      <p className="message" role="alert">
        The scene did not load. {loaded.reason}
      </p>
      <a href={startHref}>All scenes</a>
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
      <a href={startHref}>All scenes</a>
    </Page>
  );
}

interface PageProps {
  readonly title: string;
  /** The page shows only after a moment, so that it does not blink if it stays for a very short time. */
  readonly soft?: boolean;
  readonly children: React.ReactNode;
}

function Page({ title, soft = false, children }: PageProps) {
  return (
    <main className={`page${soft ? " page-soft" : ""}`}>
      <header className="page-header">
        <h1>{title}</h1>
      </header>
      {children}
    </main>
  );
}
