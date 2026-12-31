import { type Book, type BookKey, bookOf, books } from "./books";
import { sourcesOf } from "./source";
import type { SceneListing } from "./types";

/**
 * The order in which a person learns: the books, the chapters of a book, and the
 * scenes of a chapter. The start page shows this order, and the end of a scene
 * shows the next scene of it.
 */
export interface Shelf<Entry extends SceneListing> {
  readonly key: BookKey;
  readonly book: Book;
  readonly chapters: readonly ShelfChapter<Entry>[];
}

export interface ShelfChapter<Entry extends SceneListing> {
  readonly number: number;
  readonly name: string;
  readonly scenes: readonly Entry[];
}

/** What a person can see before a scene and after it. */
export interface Way<Entry extends SceneListing> {
  /** The scenes to see first. A scene that is not built yet is not here. */
  readonly before: readonly Entry[];
  /** The next scene of the same main book, or null after the last one. */
  readonly next: Entry | null;
}

/** From the smallest place to the largest. At the same place, the id decides. */
export function inOrder(a: SceneListing, b: SceneListing): number {
  return a.place - b.place || (a.id < b.id ? -1 : 1);
}

/** The number of a chapter from the words of a source: 14 for "14, section 14.3.3". */
export function chapterNumber(chapter: string): number {
  return Number.parseInt(chapter, 10);
}

/**
 * The books that have scenes, in the order of `books.ts`. A scene that serves two
 * books is on both shelves. A scene without a book is on none.
 */
export function shelvesOf<Entry extends SceneListing>(
  entries: readonly Entry[],
): readonly Shelf<Entry>[] {
  return (Object.keys(books) as BookKey[]).flatMap((key) => {
    const chapters = new Map<number, Entry[]>();
    for (const entry of entries) {
      // A scene has one place in a book: the chapter that its source names first.
      const source = sourcesOf(entry).find(({ book }) => book === key);
      if (source !== undefined) {
        const number = chapterNumber(source.chapter);
        chapters.set(number, [...(chapters.get(number) ?? []), entry]);
      }
    }
    if (chapters.size === 0) {
      return [];
    }
    const book = bookOf(key);
    return [
      {
        key,
        book,
        chapters: [...chapters]
          .sort(([a], [b]) => a - b)
          .map(([number, scenes]) => ({
            number,
            name: book.chapters[number] ?? "",
            scenes: inLearningOrder(scenes, entries),
          })),
      },
    ];
  });
}

/**
 * The scenes of a chapter by their place, but a scene to see first is before the
 * scenes that need it. This is also true if a scene of another chapter is between
 * them. If two scenes name each other, no order is right, and both still show.
 */
function inLearningOrder<Entry extends SceneListing>(
  scenes: readonly Entry[],
  all: readonly Entry[],
): readonly Entry[] {
  const ordered: Entry[] = [];
  const visited = new Set<Entry>();
  const visit = (entry: Entry): void => {
    if (visited.has(entry)) {
      return;
    }
    visited.add(entry);
    firstOf(entry, all).toSorted(inOrder).forEach(visit);
    if (scenes.includes(entry)) {
      ordered.push(entry);
    }
  };
  scenes.toSorted(inOrder).forEach(visit);
  return ordered;
}

function firstOf<Entry extends SceneListing>(
  { first }: SceneListing,
  all: readonly Entry[],
): readonly Entry[] {
  return first.flatMap((id) => all.find((entry) => entry.id === id) ?? []);
}

/**
 * A scene is on the way through one book only: the one that its source names first. So
 * the way through a book has no ring, and it shows each of these scenes one time.
 */
function pathOf<Entry extends SceneListing>(
  scene: Entry,
  entries: readonly Entry[],
): { readonly path: readonly Entry[]; readonly place: number } {
  const mainBook = (entry: Entry) => sourcesOf(entry)[0]?.book;
  const path = shelvesOf(entries)
    .filter(({ key }) => key === mainBook(scene))
    .flatMap(({ chapters }) => chapters.flatMap(({ scenes }) => scenes))
    .filter((entry) => mainBook(entry) === mainBook(scene));
  return { path, place: path.findIndex(({ id }) => id === scene.id) };
}

export function wayOf<Entry extends SceneListing>(
  scene: Entry,
  entries: readonly Entry[],
): Way<Entry> {
  const { path, place } = pathOf(scene, entries);
  return {
    before: firstOf(scene, entries),
    next: place === -1 ? null : (path[place + 1] ?? null),
  };
}

/**
 * The scene to go on with, for a person who was in `last`: this scene, or the next one
 * of its book that the person did not see. After the last scene, the scenes at the start
 * of the book follow. Null if the person saw the full book.
 */
export function goOnWith<Entry extends SceneListing>(
  last: Entry,
  isSeen: (entry: Entry) => boolean,
  entries: readonly Entry[],
): Entry | null {
  const { path, place } = pathOf(last, entries);
  const open = path.map((entry) => !isSeen(entry));
  const next = open.indexOf(true, Math.max(place, 0));
  return path[next === -1 ? open.indexOf(true) : next] ?? null;
}
