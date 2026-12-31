import { bookOf } from "./books";
import type { PageRange, SceneListing, SourceRef } from "./types";

/** The books of a scene as a list. */
export function sourcesOf({ source }: Pick<SceneListing, "source">): readonly SourceRef[] {
  return source === null ? [] : "book" in source ? [source] : source;
}

function isOne(pages: PageRange | readonly PageRange[]): pages is PageRange {
  return typeof pages[0] === "number";
}

export function rangesOf(pages: SourceRef["pages"]): readonly PageRange[] {
  if (pages === undefined) {
    return [];
  }
  return isOne(pages) ? [pages] : pages;
}

/** The words for one book, for example "Some Book, 2nd edition, chapter 3, pages 10 to 12, 15". */
export function sourceText({ book, chapter, pages }: SourceRef): string {
  const { title, edition, pagesOf } = bookOf(book);
  const ranges = rangesOf(pages);
  const parts = ranges.map(([first, last]) =>
    first === last ? `${first}` : `${first} to ${last}`,
  );
  const one = ranges.length === 1 && ranges[0]?.[0] === ranges[0]?.[1];
  const words = [
    one ? "page" : "pages",
    parts.join(", "),
    ...(pagesOf === undefined ? [] : [pagesOf]),
  ];
  const where = parts.length === 0 ? [] : [words.join(" ")];
  const name = /^\d+ and \d/.test(chapter) ? "chapters" : "chapter";
  return [title, edition, `${name} ${chapter}`, ...where].join(", ");
}
