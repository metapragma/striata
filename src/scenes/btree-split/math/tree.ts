/**
 * A B+-tree, and the insertion of one row in single moments. A page has room for
 * four rows, or for four signs. This is the rule of the book for five pointers
 * in a node.
 *
 * While a row goes in, a page can have one row or one sign too many.
 */

/** How many rows, or how many signs, a page has room for. */
export const ROOM = 4;

export interface RowPage {
  readonly kind: "rows";
  readonly key: string;
  /** The ids of its rows, from small to large. */
  readonly rows: readonly number[];
}

export interface SignPage {
  readonly kind: "signs";
  readonly key: string;
  /** Sign `i` stands between page `i` and page `i + 1`: it is the smallest id on its right side. */
  readonly signs: readonly number[];
  readonly pages: readonly Page[];
}

export type Page = RowPage | SignPage;

/** What the last change did: a row went in, a page of rows was cut, or a page of signs was cut. */
export interface Moment {
  readonly change: "row" | "cut rows" | "cut signs";
  /** The id of the row, or the number of the sign that went up. */
  readonly number: number;
  readonly tree: Page;
}

export function pagesOfRows(page: Page): readonly RowPage[] {
  return page.kind === "rows" ? [page] : page.pages.flatMap(pagesOfRows);
}

/** The pages of signs, one list for each floor. The first list is the floor above the rows. */
export function floorsOf(page: Page): readonly (readonly SignPage[])[] {
  if (page.kind === "rows") {
    return [];
  }
  const below = page.pages.map(floorsOf);
  const count = below[0]?.length ?? 0;
  return [
    ...Array.from({ length: count }, (_, floor) => below.flatMap((floors) => floors[floor] ?? [])),
    [page],
  ];
}

/** The signs on the lowest floor of signs. */
export const signsOf = (page: Page): readonly number[] =>
  (floorsOf(page)[0] ?? []).flatMap(({ signs }) => signs);

/** The index of the page below that has the id. At a sign, go right if the id is the sign or more. */
function wayDown({ signs }: SignPage, id: number): number {
  return signs.filter((sign) => sign <= id).length;
}

/** The pages from the top to the row. Each of them must be read to find it. */
export function pathTo(page: Page, id: number): readonly Page[] {
  if (page.kind === "rows") {
    return [page];
  }
  const next = page.pages[wayDown(page, id)];
  return next === undefined ? [page] : [page, ...pathTo(next, id)];
}

/** How many rows, or how many signs, are on a page. */
export const countOn = (page: Page): number =>
  (page.kind === "rows" ? page.rows : page.signs).length;
export const isTooFull = (page: Page): boolean => countOn(page) > ROOM;

function putRow(page: Page, id: number): Page {
  if (page.kind === "rows") {
    return { ...page, rows: [...page.rows, id].sort((a, b) => a - b) };
  }
  const way = wayDown(page, id);
  return { ...page, pages: page.pages.map((below, i) => (i === way ? putRow(below, id) : below)) };
}

interface Cut {
  readonly change: Exclude<Moment["change"], "row">;
  readonly left: Page;
  readonly sign: number;
  readonly right: Page;
}

/**
 * Cuts a page that is too full. The left half stays in the old page.
 *
 * - Rows: the left half has one row more. The sign has the number of the first row
 *   on the right. The row stays, because it is data.
 * - Signs: the middle sign goes up and stays in none of the two pages. So both
 *   halves have the same number of signs.
 */
function cut(page: Page): Cut {
  if (page.kind === "rows") {
    const middle = Math.ceil(page.rows.length / 2);
    const right = page.rows.slice(middle);
    const [sign = Number.NaN] = right;
    return {
      change: "cut rows",
      left: { ...page, rows: page.rows.slice(0, middle) },
      sign,
      right: { kind: "rows", key: `from ${sign}`, rows: right },
    };
  }
  const middle = Math.ceil(page.pages.length / 2);
  const sign = page.signs[middle - 1] ?? Number.NaN;
  return {
    change: "cut signs",
    left: { ...page, signs: page.signs.slice(0, middle - 1), pages: page.pages.slice(0, middle) },
    sign,
    right: {
      kind: "signs",
      // One sign can go up from more than one floor, so the name has the floor, too.
      key: `floor ${floorsOf(page).length} from ${sign}`,
      signs: page.signs.slice(middle),
      pages: page.pages.slice(middle),
    },
  };
}

/** Cuts the lowest page that is too full, or gives null if there is none. */
function cutLowest(page: Page): { readonly tree: Page; readonly cut: Cut } | null {
  if (page.kind === "signs") {
    for (const [i, below] of page.pages.entries()) {
      const deeper = cutLowest(below);
      if (deeper !== null) {
        const pages = page.pages.map((other, j) => (j === i ? deeper.tree : other));
        return { ...deeper, tree: { ...page, pages } };
      }
      if (isTooFull(below)) {
        const parts = cut(below);
        return {
          cut: parts,
          tree: {
            ...page,
            signs: page.signs.toSpliced(i, 0, parts.sign),
            pages: page.pages.toSpliced(i, 1, parts.left, parts.right),
          },
        };
      }
    }
  }
  return null;
}

/** The top page has no page above it. If it is too full, a new top page takes the sign. */
function cutTop(page: Page): { readonly tree: Page; readonly cut: Cut } | null {
  if (!isTooFull(page)) {
    return null;
  }
  const parts = cut(page);
  const key = `top ${floorsOf(page).length + 1}`;
  return {
    cut: parts,
    tree: { kind: "signs", key, signs: [parts.sign], pages: [parts.left, parts.right] },
  };
}

/** All moments of the insertion of one row. The last one has no page that is too full. */
export function insert(tree: Page, id: number): readonly Moment[] {
  const moments: Moment[] = [{ change: "row", number: id, tree: putRow(tree, id) }];
  for (;;) {
    const last = moments.at(-1)?.tree ?? tree;
    const next = cutLowest(last) ?? cutTop(last);
    if (next === null) {
      return moments;
    }
    moments.push({ change: next.cut.change, number: next.cut.sign, tree: next.tree });
  }
}
