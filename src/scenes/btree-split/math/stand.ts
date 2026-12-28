/**
 * The picture of a tree: each sign stands over the cut between two pages. Left
 * of the sign, all numbers are smaller. On its right side, no number is smaller.
 * So the picture needs no line from page to page.
 */
import type { Place } from "../../../math/drawing";
import type { Radii } from "../../../math/outline";
import type { Shot, Staged, Tile, Wire } from "./shot";
import { floorsOf, type Page, pagesOfRows, ROOM, type SignPage } from "./tree";

/** A shot that is not complete yet. */
export type Draft = {
  -readonly [K in Exclude<keyof Shot, "order">]: Record<string, Shot[K][keyof Shot[K]]>;
};

/** The sizes of the pages. They get smaller when there are more pages. */
interface Size {
  readonly width: number;
  /** The height of a row. */
  readonly row: number;
  /** The space between two pages. The post of a sign stands in it. */
  readonly gap: number;
  /** The upper edge of the first row. */
  readonly top: number;
  /** The height of a page of signs. */
  readonly signs: number;
}

const SIZES: readonly Size[] = [
  { width: 50, row: 9.78, gap: 0, top: -14, signs: 10.6 },
  { width: 46.7, row: 8.6, gap: 10, top: 2, signs: 10.6 },
  { width: 42, row: 7.2, gap: 7, top: 5, signs: 9.6 },
  { width: 34.5, row: 6.5, gap: 5.6, top: 7, signs: 9 },
  { width: 28, row: 6, gap: 4.6, top: 8, signs: 8.6 },
  { width: 23.8, row: 5.7, gap: 4, top: 9, signs: 8.4 },
];

/** The narrow space between two rows of a page, and the space from a page of signs to what is below it. */
export const SLIT = 0.36;
const BELOW = 3.2;
/** A page of signs has this space around its signs. */
const EDGE = 0.75;
/** The width of a sign, for a page of signs with the height 1, and the width of an empty place. */
const SIGN = 1.2;
const HOLE = 0.62;

const ROUND = 0.42;

export const middleOf = ({ start, width }: Tile): number => start[0] + width / 2;

export function tile(start: Place, width: number, height: number, more: Partial<Tile> = {}): Tile {
  const r = ROUND * height;
  return {
    start,
    width,
    height,
    radii: [r, r, r, r],
    tab: Math.max(0.42 * width, 1.45 * height),
    light: 0,
    strength: 1,
    loose: 0,
    ...more,
  };
}

/** The corners of place `i` of a page of rows. A row that has no place in the page has its own form. */
function cornersIn(i: number, height: number): Radii {
  const r = ROUND * height;
  const [upper, lower] = [i === 0 || i >= ROOM ? r : 0, i >= ROOM - 1 ? r : 0];
  return [upper, upper, lower, lower];
}

/** Place `i` of a page of rows with its left upper corner at `x` and `top`. */
export function placeIn(
  [x, top]: Place,
  width: number,
  height: number,
  i: number,
  more: Partial<Tile> = {},
): Tile {
  // A row too many stands a little below the page.
  const y = top + height / 2 + i * (height + SLIT) + (i >= ROOM ? 0.9 : 0);
  return tile([x, y], width, height, { radii: cornersIn(i, height), ...more });
}

export interface Light {
  /** The ids of the rows and the numbers of the signs that are bright. */
  readonly rows: (id: number) => boolean;
  readonly signs: (sign: number) => boolean;
}

export interface Standing {
  readonly tree: Page;
  readonly light: Light;
  /** A sign that is not in its page yet, because the page has no place for it. */
  readonly over?: number;
  /** A row that comes: it stands over its page. */
  readonly coming?: number;
  /** The new pages, and where they come from. */
  readonly cutFrom?: Standing;
  /** A new sign that shows for the first time. It comes out of the row with its number. */
  readonly fresh?: number;
}

const lit = (on: boolean): number => (on ? 1 : 0);

/** The places of the pages of rows: the left end of each page, and the sizes. */
export function sizesOf(tree: Page): { readonly size: Size; readonly left: (i: number) => number } {
  const count = pagesOfRows(tree).length;
  const size = SIZES[Math.min(count, SIZES.length) - 1] ?? (SIZES[0] as Size);
  const all = count * size.width + (count - 1) * size.gap;
  return { size, left: (i) => -all / 2 + i * (size.width + size.gap) };
}

export function stand(standing: Standing): Shot {
  const { tree, light, over, coming, cutFrom, fresh } = standing;
  const before = cutFrom === undefined ? null : stand(cutFrom);
  const { size, left } = sizesOf(tree);
  const shot: Draft = {
    places: {},
    pages: {},
    holes: {},
    rows: {},
    signs: {},
    posts: {},
    links: {},
    words: {},
  };
  const old = cutFrom === undefined ? [] : pagesOfRows(cutFrom.tree);

  const leaves = pagesOfRows(tree);
  for (const [p, page] of leaves.entries()) {
    const corner: Place = [left(p), size.top];
    // The empty places of a new page come out from behind the page that was cut.
    const parent = old.some(({ key }) => key === page.key) ? undefined : leaves[p - 1];
    for (let i = 0; i < ROOM; i++) {
      const place = placeIn(corner, size.width, size.row, i);
      const from = parent === undefined ? undefined : before?.places[`${parent.key} ${i}`];
      shot.places[`${page.key} ${i}`] = staged(place, from);
    }
    for (const [i, id] of page.rows.entries()) {
      shot.rows[id] = placeIn(corner, size.width, size.row, i, { light: lit(light.rows(id)) });
    }
  }

  const height = size.signs;
  const bottom = size.top + ROOM * size.row + (ROOM - 1) * SLIT;
  const floors = floorsOf(tree);
  let first = 0;
  const yOf = (floor: number): number =>
    size.top - (floor + 1) * BELOW - (floor + 0.5) * height - 0.4 * floor;
  for (const [floor, pages] of floors.entries()) {
    first = 0;
    const y = yOf(floor);
    for (const page of pages) {
      const count = pagesOfRows(page).length;
      const [start, end] = [left(first), left(first + count - 1) + size.width];
      shot.pages[page.key] = staged(
        tile([start, y], end - start, height),
        cutHalf(page, first, before, cutFrom),
      );
      const inPage = page.signs.filter((sign) => sign !== over);
      for (let i = Math.min(inPage.length, ROOM); i < ROOM; i++) {
        const [width, hole] = [HOLE * height, height - 2 * EDGE];
        shot.holes[`${page.key} ${i}`] = tile(
          [end - EDGE - (ROOM - i) * width - (ROOM - 1 - i) * EDGE, y],
          width,
          hole,
        );
      }
      let at = first;
      for (const [i, sign] of page.signs.entries()) {
        at += pagesOfRows(page.pages[i] as Page).length;
        const x = left(at) - size.gap / 2;
        const up = sign === over ? height : 0;
        const width = SIGN * height;
        const own = tile([x - width / 2, y - up], width, height - 2 * EDGE, {
          light: lit(light.signs(sign)),
        });
        const row = shot.rows[sign];
        const from =
          sign !== fresh || row === undefined
            ? undefined
            : tile(row.start, 1.35 * row.height, row.height, { strength: 0, light: 1, loose: 1 });
        shot.signs[sign] = staged(own, from);
        const post: Wire = {
          start: [x, y - up + own.height / 2],
          end: [x, bottom],
          light: own.light,
          strength: 1,
        };
        shot.posts[sign] = post;
      }
      first += count;
    }
  }

  if (coming !== undefined) {
    const p = leaves.findLastIndex(({ rows }) => (rows[0] ?? 0) <= coming);
    const top = yOf(floors.length - 1);
    const wait: Place =
      floors.length === 0
        ? [left(0) + size.width + 9, size.top + 1.5 * size.row]
        : [left(Math.max(p, 0)), top - height / 2 - size.row / 2 - 2.4];
    const r = size.row / 2;
    const row = tile(wait, size.width, size.row, { light: 1, loose: 1, radii: [r, r, r, r] });
    const away: Place = floors.length === 0 ? [wait[0] + 12, wait[1]] : [wait[0], wait[1] - 5];
    shot.rows[coming] = staged(row, { ...row, start: away, strength: 0 });
  }
  return shot;
}

function staged(item: Tile, from: Tile | undefined): Staged<Tile> {
  return from === undefined ? item : { ...item, from };
}

/**
 * Where a page of signs starts when it is a part of a page that was cut. The two
 * parts lie side by side and look like the old page.
 */
function cutHalf(
  page: SignPage,
  first: number,
  before: Shot | null,
  cutFrom: Standing | undefined,
): Tile | undefined {
  if (before === null || cutFrom === undefined) {
    return undefined;
  }
  const signs = (floorsOf(cutFrom.tree)[0] ?? []).find((old) =>
    page.signs.every((sign) => old.signs.includes(sign)),
  );
  const whole = signs === undefined ? undefined : before.pages[signs.key];
  if (signs === undefined || whole === undefined || signs.signs.length <= ROOM) {
    return undefined;
  }
  const { size, left } = sizesOf(cutFrom.tree);
  const count = pagesOfRows(page).length;
  const [a, b, c, d] = whole.radii;
  const isTop = page.signs.length === 1;
  if (isTop) {
    return undefined;
  }
  return first === 0
    ? { ...whole, width: left(count) - size.gap / 2 - whole.start[0], radii: [a, 0, 0, d] }
    : {
        ...whole,
        start: [left(first) - size.gap / 2, whole.start[1]],
        width: whole.start[0] + whole.width - left(first) + size.gap / 2,
        radii: [0, b, c, 0],
      };
}
