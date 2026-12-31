import { useEffect, useRef, useState } from "react";
import { goOnWith, type Shelf, type ShelfChapter, shelvesOf } from "../scenes/path";
import type { SceneListing } from "../scenes/types";
import { type Progress, progressStore } from "../storage/progress";
import { SceneCard } from "./SceneCard";

interface StartPageProps {
  readonly entries: readonly SceneListing[];
  /** The scene that the person came from, or null. */
  readonly from: React.RefObject<string | null>;
}

/** What the browser keeps about the person. */
interface Past {
  /** The scene that the person was in last. */
  readonly last: SceneListing | undefined;
  readonly scenes: ReadonlyMap<string, Progress>;
}

/**
 * All scenes by field, book and chapter, in the order in which a person learns. A
 * scene without a book is not here, but a link can open it.
 */
export function StartPage({ entries, from }: StartPageProps) {
  const past = usePast(entries);
  const list = useRef<HTMLElement>(null);

  // The person goes on at the scene that they came from.
  useEffect(() => {
    if (past !== null) {
      const links = list.current?.querySelectorAll<HTMLElement>(".shelf a[data-scene-id]") ?? [];
      [...links].find(({ dataset }) => dataset.sceneId === from.current)?.focus();
    }
  }, [past, from]);

  const shelves = shelvesOf(entries);
  return (
    <main className="page start-page" ref={list}>
      <header className="page-header">
        <h1>Scenes</h1>
        <nav className="books" aria-label="Books">
          {shelves.map(({ key, book }) => (
            <button key={key} type="button" onClick={() => goToShelf(key)}>
              {book.field}
            </button>
          ))}
        </nav>
      </header>
      {/* The list comes together with the past, so that no line of it moves later. */}
      {past !== null && (
        <>
          <GoOn past={past} entries={entries} />
          {shelves.map((shelf) => (
            <BookShelf key={shelf.key} shelf={shelf} past={past} />
          ))}
        </>
      )}
    </main>
  );
}

/** Null until the browser gives the saved data, which takes less than a moment. */
function usePast(entries: readonly SceneListing[]): Past | null {
  const [past, setPast] = useState<Past | null>(null);
  useEffect(() => {
    let current = true;
    readPast(entries).then(
      (read) => current && setPast(read),
      () => current && setPast({ last: undefined, scenes: new Map() }),
    );
    return () => {
      current = false;
    };
  }, [entries]);
  return past;
}

async function readPast(entries: readonly SceneListing[]): Promise<Past> {
  const store = progressStore();
  const last = await store.last();
  const scenes = new Map<string, Progress>();
  await Promise.all(
    entries.map(async ({ id, seconds }) => {
      const progress = await store.load(id);
      if (progress !== null) {
        // Less than half a second is nothing left. The saved data can also be from before "seen".
        const seen = progress.seen || seconds - progress.t <= 0.5;
        scenes.set(id, { ...progress, seen });
      }
    }),
  );
  return { last: entries.find(({ id }) => id === last), scenes };
}

/** The buttons are not links, because the end of the address names a scene. */
function goToShelf(key: string): void {
  const title = document.getElementById(key);
  title?.scrollIntoView();
  title?.focus({ preventScroll: true });
}

/** For a person who comes back: the scene that they did not finish, or the next one. */
function GoOn({
  past: { last, scenes },
  entries,
}: {
  readonly past: Past;
  readonly entries: readonly SceneListing[];
}) {
  const isSeen = ({ id }: SceneListing) => scenes.get(id)?.seen === true;
  const scene = last === undefined ? null : goOnWith(last, isSeen, entries);
  return scene === null ? null : (
    <section className="chapter" aria-labelledby="go-on">
      <h2 id="go-on">Go on</h2>
      <SceneCard scene={scene} progress={scenes.get(scene.id)} />
    </section>
  );
}

interface BookShelfProps {
  readonly shelf: Shelf<SceneListing>;
  readonly past: Past;
}

function BookShelf({ shelf: { key, book, chapters }, past }: BookShelfProps) {
  return (
    <section className="shelf">
      <h2 id={key} tabIndex={-1}>
        {book.field}
      </h2>
      <p className="muted">
        {book.title}, {book.edition}. {book.authors}.
      </p>
      {chapters.map((chapter) => (
        <Chapter key={chapter.number} chapter={chapter} past={past} />
      ))}
    </section>
  );
}

interface ChapterProps {
  readonly chapter: ShelfChapter<SceneListing>;
  readonly past: Past;
}

function Chapter({ chapter, past }: ChapterProps) {
  return (
    <section className="chapter">
      <h3>
        <span>{chapter.number}</span> <span>{chapter.name}</span>
      </h3>
      <ul>
        {chapter.scenes.map((scene) => (
          <li key={scene.id}>
            <SceneCard scene={scene} progress={past.scenes.get(scene.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
