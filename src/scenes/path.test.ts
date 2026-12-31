import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { BookKey } from "./books";
import { goOnWith, inOrder, shelvesOf, wayOf } from "./path";
import { sourcesOf } from "./source";
import type { SceneListing, SourceRef } from "./types";

const BOOKS = [
  "database-system-concepts",
  "three-easy-pieces",
  "advanced-types",
] as const satisfies BookKey[];

function listing(id: string, facts: Partial<SceneListing> = {}): SceneListing {
  return { id, title: id, question: "", source: null, first: [], place: 0, seconds: 1, ...facts };
}

function chapter(number: number, book: BookKey = BOOKS[0]): SourceRef {
  return { book, chapter: `${number}, section ${number}.1` };
}

/** Each of the books has these chapters. */
const chapterNumbers = fc.constantFrom(4, 5, 7);

const sources = fc.oneof(
  { weight: 1, arbitrary: fc.constant(null) },
  {
    weight: 6,
    arbitrary: fc.uniqueArray(
      fc
        .tuple(fc.constantFrom(...BOOKS), chapterNumbers)
        .map(([book, number]) => chapter(number, book)),
      { minLength: 1, maxLength: 3, selector: ({ book }) => book },
    ),
  },
);

/**
 * Scenes in a mixed order. `first` can name only scenes with a smaller number, so
 * there is no ring. It can also name a scene that is not built.
 */
const scenes: fc.Arbitrary<readonly SceneListing[]> = fc
  .array(
    fc.record({
      source: sources,
      place: fc.integer({ min: 0, max: 3 }),
      back: fc.uniqueArray(fc.integer({ min: 1, max: 4 }), { maxLength: 2 }),
      order: fc.integer(),
    }),
    { maxLength: 12 },
  )
  .map((all) =>
    all
      .map(({ source, place, back, order }, i) => ({
        order,
        scene: listing(`scene-${i}`, { source, place, first: back.map((b) => `scene-${i - b}`) }),
      }))
      .toSorted((a, b) => a.order - b.order)
      .map(({ scene }) => scene),
  );

const idsOf = (list: readonly SceneListing[]) => list.map(({ id }) => id);

/** All scenes that a person must see before a scene, also those of other chapters. */
function neededFor(scene: SceneListing, all: readonly SceneListing[]): readonly string[] {
  return scene.first.flatMap((id) => {
    const found = all.find((other) => other.id === id);
    return found === undefined ? [] : [id, ...neededFor(found, all)];
  });
}

describe("the shelves of the start page", () => {
  test.prop([scenes])("have each scene one time for each of its books", (all) => {
    const shown = shelvesOf(all).flatMap(({ key, chapters }) =>
      chapters.flatMap(({ number, scenes: some }) => some.map(({ id }) => [id, key, number])),
    );
    const wanted = all.flatMap((scene) =>
      sourcesOf(scene).map(({ book, chapter }) => [scene.id, book, Number.parseInt(chapter, 10)]),
    );
    expect(shown.toSorted()).toEqual(wanted.toSorted());
  });

  test.prop([scenes])(
    "have the books and the chapters in order, and none without a scene",
    (all) => {
      const shelves = shelvesOf(all);
      const places = shelves.map(({ key }) => BOOKS.indexOf(key));
      expect(places).toEqual(places.toSorted((a, b) => a - b));
      for (const { chapters } of shelves) {
        const numbers = chapters.map(({ number }) => number);
        expect(numbers).toEqual([...new Set(numbers)].toSorted((a, b) => a - b));
        expect(chapters.filter((one) => one.scenes.length === 0 || one.name === "")).toEqual([]);
      }
    },
  );

  test.prop([scenes])("have a scene after all scenes of its chapter that it needs", (all) => {
    for (const { chapters } of shelvesOf(all)) {
      for (const { scenes: some } of chapters) {
        const ids = idsOf(some);
        for (const [i, scene] of some.entries()) {
          expect(neededFor(scene, all).filter((id) => ids.indexOf(id) > i)).toEqual([]);
        }
      }
    }
  });

  test.prop([scenes])("follow the places if no scene needs another one", (all) => {
    const free = all.map((scene) => ({ ...scene, first: [] }));
    for (const { chapters } of shelvesOf(free)) {
      for (const { scenes: some } of chapters) {
        expect(some).toEqual(some.toSorted(inOrder));
      }
    }
  });

  it("show both scenes if they need each other", () => {
    const ring = [
      listing("a", { source: chapter(1), first: ["b"] }),
      listing("b", { source: chapter(1), first: ["a"] }),
    ];
    const shown = shelvesOf(ring).flatMap(({ chapters }) => chapters.flatMap((one) => one.scenes));
    expect(idsOf(shown).toSorted()).toEqual(["a", "b"]);
  });
});

describe("the way from a scene", () => {
  test.prop([scenes])("goes through all scenes of a main book one time and then stops", (all) => {
    for (const book of BOOKS) {
      const inBook = all.filter((scene) => sourcesOf(scene)[0]?.book === book);
      const after = new Set(inBook.map((scene) => wayOf(scene, all).next?.id));
      let scene = inBook.find(({ id }) => !after.has(id)) ?? null;
      const seen: string[] = [];
      while (scene !== null) {
        expect(seen).not.toContain(scene.id);
        seen.push(scene.id);
        scene = wayOf(scene, all).next;
      }
      expect(seen.toSorted()).toEqual(idsOf(inBook).toSorted());
    }
  });

  it("goes from the last scene of a chapter to the first one of the next chapter", () => {
    const all = [
      listing("late", { source: chapter(14), place: 1 }),
      listing("second", { source: chapter(7), place: 2 }),
      listing("first", { source: chapter(7), place: 1 }),
      listing("other-book", { source: chapter(7, "advanced-types"), place: 3 }),
    ];
    const next = (id: string) =>
      wayOf(all.find((scene) => scene.id === id) ?? listing(""), all).next?.id;
    expect(["first", "second", "late", "other-book"].map(next)).toEqual([
      "second",
      "late",
      undefined,
      undefined,
    ]);
  });

  it("has nothing after a scene without a book", () => {
    const sample = listing("sample");
    expect(wayOf(sample, [sample])).toEqual({ before: [], next: null });
  });

  it("names the scenes to see first in their order, without those that are not built", () => {
    const [a, b] = [listing("a"), listing("b")];
    const scene = listing("c", { first: ["b", "not-built", "a"] });
    expect(wayOf(scene, [a, b, scene]).before).toEqual([b, a]);
  });
});

describe("the scene to go on with", () => {
  /** A scene and all scenes after it on the way. */
  const wayFrom = (scene: SceneListing | null, all: readonly SceneListing[]): SceneListing[] =>
    scene === null ? [] : [scene, ...wayFrom(wayOf(scene, all).next, all)];

  test.prop([scenes, fc.array(fc.boolean(), { minLength: 12, maxLength: 12 })])(
    "is the first one on the way that the person did not see, and then the first one of the book",
    (all, marks) => {
      const isSeen = (scene: SceneListing) => marks[all.indexOf(scene)] === true;
      const isOpen = (scene: SceneListing) => !isSeen(scene);
      for (const last of all) {
        const book = sourcesOf(last)[0]?.book;
        const inBook = all.filter((scene) => sourcesOf(scene)[0]?.book === book);
        const fullWay = inBook
          .map((scene) => wayFrom(scene, all))
          .find(({ length }) => length === inBook.length);
        const expected = wayFrom(last, all).find(isOpen) ?? fullWay?.find(isOpen) ?? null;
        expect(goOnWith(last, isSeen, all)).toBe(book === undefined ? null : expected);
      }
    },
  );
});
