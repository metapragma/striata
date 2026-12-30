import type { PageRange, SourceRef } from "./types";

function isOne(pages: PageRange | readonly PageRange[]): pages is PageRange {
  return typeof pages[0] === "number";
}

export function rangesOf(pages: SourceRef["pages"]): readonly PageRange[] {
  if (pages === undefined) {
    return [];
  }
  return isOne(pages) ? [pages] : pages;
}

/** The words for one book, for example "Some book, chapter 3, pages 10 to 12, 15". */
export function sourceText({ book, chapter, pages }: SourceRef): string {
  const ranges = rangesOf(pages);
  const parts = ranges.map(([first, last]) =>
    first === last ? `${first}` : `${first} to ${last}`,
  );
  const one = ranges.length === 1 && ranges[0]?.[0] === ranges[0]?.[1];
  const where = parts.length === 0 ? "" : `, ${one ? "page" : "pages"} ${parts.join(", ")}`;
  return `${book}, chapter ${chapter}${where}`;
}
