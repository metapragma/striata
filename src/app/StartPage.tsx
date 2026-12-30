import { type Shelf, type ShelfChapter, shelvesOf } from "../scenes/path";
import type { SceneListing } from "../scenes/types";
import { SceneCard } from "./SceneCard";

/**
 * All scenes by field, book and chapter, in the order in which a person learns. A
 * scene without a book is not here, but a link can open it.
 */
export function StartPage({ entries }: { readonly entries: readonly SceneListing[] }) {
  return (
    <main className="page start-page">
      <header className="page-header">
        <h1>Scenes</h1>
      </header>
      {shelvesOf(entries).map((shelf) => (
        <BookShelf key={shelf.key} shelf={shelf} />
      ))}
    </main>
  );
}

function BookShelf({ shelf: { book, chapters } }: { readonly shelf: Shelf<SceneListing> }) {
  return (
    <section className="shelf">
      <h2>{book.field}</h2>
      <p className="muted">
        {book.title}, {book.edition}. {book.authors}.
      </p>
      {chapters.map((chapter) => (
        <Chapter key={chapter.number} chapter={chapter} />
      ))}
    </section>
  );
}

function Chapter({ chapter }: { readonly chapter: ShelfChapter<SceneListing> }) {
  return (
    <section className="chapter">
      <h3>
        <span>{chapter.number}</span> <span>{chapter.name}</span>
      </h3>
      <ul>
        {chapter.scenes.map((scene) => (
          <li key={scene.id}>
            <SceneCard scene={scene} />
          </li>
        ))}
      </ul>
    </section>
  );
}
