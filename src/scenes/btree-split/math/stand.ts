/**
 * The picture of a tree: each sign stands over the cut between two pages. Left
 * of the sign, all numbers are smaller. On its right side, no number is smaller.
 * So the picture needs no line from page to page.
 */
import { edgesOf, label, type Place } from "../../../math/drawing";
import type { Radii } from "../../../math/outline";
import { cornersOf } from "../../../math/table";
import { pilotWith } from "./pilots";
import type { Form, Size } from "./places";
import type { Row, Shot, Tile, Wire } from "./shot";
import { floorsOf, type Page, pagesOfRows, ROOM } from "./tree";

type Open<Parts> = { [K in keyof Parts]: Record<string, Parts[K][keyof Parts[K]]> };

/** A shot that is not complete yet. */
type Draft = Open<Omit<Shot, "order" | "starts">> & { readonly starts: Open<Shot["starts"]> };

export const draft = (): Draft => ({
  places: {},
  pages: {},
  holes: {},
  rows: {},
  signs: {},
  posts: {},
  links: {},
  words: {},
  starts: { places: {}, pages: {}, rows: {}, signs: {} },
});

/** The narrow space between two rows of a page, and the space from a page of signs to what is below it. */
export const SLIT = 0.36;
const BELOW = 3.2;
/** A row that has no place in its page stands a little below it. */
const TOO_MANY = 0.9;
/** The space between two floors of signs is a little larger. */
const BETWEEN = 0.4;
/** A page of signs has this space around its signs. */
const EDGE = 0.75;
/** The width of a sign with its space above and below, for the height 1. */
const SIGN = 1.2;
/** The size of the number on a sign with the height 1. */
export const ON_SIGN = 0.79;

const ROUND = 0.42;

export function tile(start: Place, width: number, height: number, more: Partial<Tile> = {}): Tile {
  const r = ROUND * height;
  return { start, width, height, radii: [r, r, r, r], light: 0, strength: 1, loose: 0, ...more };
}

/** The corners of place `i` of a page of rows. A row that has no place in the page has its own form. */
function cornersIn(i: number, height: number): Radii {
  const [up, down] = i < ROOM ? cornersOf(i, ROOM, 1) : [1, 1];
  const [upper, lower] = [up * ROUND * height, down * ROUND * height];
  return [upper, upper, lower, lower];
}

/** Place `i` of a page of rows with its left upper corner at `x` and `top`. */
export function placeIn(x: number, { top, width, row }: Size, i: number, light = 0): Tile {
  const y = top + row / 2 + i * (row + SLIT) + (i >= ROOM ? TOO_MANY : 0);
  return tile([x, y], width, row, { radii: cornersIn(i, row), light });
}

/** A row in place `i` of a page. */
export const rowIn = (x: number, size: Size, i: number, light: number): Row => ({
  ...placeIn(x, size, i, light),
  words: { number: size.number, name: size.name, end: size.end, tab: size.tab },
});

export interface Light {
  /** The ids of the rows and the numbers of the signs that are bright. */
  readonly rows: (id: number) => boolean;
  readonly signs: (sign: number) => boolean;
}

export interface Standing {
  readonly tree: Page;
  readonly light: Light;
  /** A row that comes: it stands above its page, or beside the first page. */
  readonly coming?: number;
  /** The tree before a page was cut. The new part comes out of the page before it. */
  readonly cutFrom?: Standing;
  /** A sign that does not show yet. */
  readonly missing?: number;
  /** A sign that shows for the first time. It comes out of the row with its number. */
  readonly fresh?: number;
  /** A sign that stands above its page, because the page has no place for it. */
  readonly over?: number;
}

const lit = (on: boolean): number => (on ? 1 : 0);

/** The places of the pages of rows: the left end of each page, and the sizes. */
export function layoutOf(form: Form, tree: Page) {
  const count = pagesOfRows(tree).length;
  const size = form.sizes[count - 1];
  if (size === undefined) {
    throw new Error(`The picture has no sizes for ${count} pages of rows.`);
  }
  const all = count * size.width + (count - 1) * size.gap;
  return {
    size,
    left: (page: number): number => -all / 2 + page * (size.width + size.gap),
    /** The middle of a page of signs. Floor 0 is the floor above the rows. */
    floor: (floor: number): number =>
      size.top - (floor + 1) * BELOW - (floor + 0.5) * size.signs - floor * BETWEEN,
    signWidth: SIGN * size.signs,
    holeWidth: form.hole * size.signs,
  };
}

/** The left end of the empty place `i` for a sign, in a page of signs that ends at `end`. */
export const holeAt = (end: number, width: number, i: number): number =>
  end - (ROOM - i) * (width + EDGE);

/**
 * A row that comes. If there is only one page, the row has the width of this page
 * and stands beside it or below it. Later it comes from above, and it is only as
 * wide as its words: so it goes down beside the numbers of its page, and these
 * numbers show. In the tall form it goes over a part of a sign for a moment.
 */
function comingRow(form: Form, tree: Page, id: number): { readonly row: Row; readonly from: Row } {
  const { size, left, floor } = layoutOf(form, tree);
  const pages = pagesOfRows(tree);
  const at = pages.findLastIndex(({ rows }) => (rows[0] ?? 0) <= id);
  const x = left(Math.max(at, 0));
  const r = ROUND * size.row;
  const loose = { light: 1, loose: 1, radii: [r, r, r, r] as const };
  if (pages.length === 1) {
    const full = rowIn(0, size, 0, 1);
    const start: Place = [x + form.beside[0], size.top + form.beside[1]];
    const away: Place = [start[0] + form.away[0], start[1] + form.away[1]];
    const row = { ...full, ...loose, start };
    return { row, from: { ...row, start: away, strength: 0 } };
  }
  const [near, space] = [0.1 * size.number, 0.27 * size.number];
  const tab = Math.min(size.tab, size.end + space);
  const [from, to] = edgesOf(
    label("name", [0, 0], pilotWith(id).name, "text", "value", { size: size.name }),
  );
  const row: Row = {
    ...tile(
      [x + size.end + near, floor(floorsOf(tree).length - 1) - (size.signs + size.row) / 2 - 2.4],
      tab + to - from + space,
      size.row,
      loose,
    ),
    words: { number: size.number, name: size.name, end: size.end, tab },
  };
  const away: Place = [row.start[0], row.start[1] - 5];
  return { row, from: { ...row, start: away, strength: 0 } };
}

/** The two parts of a page of signs that is cut at `x`. Together they look like the whole page. */
function halvesOf(page: Tile, x: number): readonly [Tile, Tile] {
  const [r1, r2, r3, r4] = page.radii;
  const [from, y] = page.start;
  return [
    { ...page, width: x - from, radii: [r1, 0, 0, r4] },
    { ...page, start: [x, y], width: from + page.width - x, radii: [0, r2, r3, 0] },
  ];
}

export function stand(form: Form, standing: Standing): Shot {
  const { tree, light, coming, cutFrom, missing, fresh, over } = standing;
  const before = cutFrom === undefined ? null : stand(form, cutFrom);
  const { size, left, floor: middleOf, signWidth, holeWidth } = layoutOf(form, tree);
  const shot = draft();

  const pages = pagesOfRows(tree);
  for (const [p, page] of pages.entries()) {
    const old = pages[p - 1];
    for (let i = 0; i < ROOM; i++) {
      const key = `${page.key} ${i}`;
      const parent = before?.places[`${old?.key} ${i}`];
      shot.places[key] = placeIn(left(p), size, i);
      if (parent !== undefined && before?.places[key] === undefined) {
        shot.starts.places[key] = parent;
      }
    }
    for (const [i, id] of page.rows.entries()) {
      shot.rows[id] = rowIn(left(p), size, i, lit(light.rows(id)));
    }
  }
  if (coming !== undefined) {
    const { row, from } = comingRow(form, tree, coming);
    shot.rows[coming] = row;
    shot.starts.rows[coming] = from;
  }

  const bottom = size.top + ROOM * size.row + (ROOM - 1) * SLIT;
  const signHeight = size.signs - 2 * EDGE;
  for (const [floor, onFloor] of floorsOf(tree).entries()) {
    const y = middleOf(floor);
    let first = 0;
    for (const [p, page] of onFloor.entries()) {
      const count = pagesOfRows(page).length;
      const [start, end] = [left(first), left(first + count - 1) + size.width];
      shot.pages[page.key] = tile([start, y], end - start, size.signs);
      const cutPage = onFloor[p - 1];
      const parent = before?.pages[`${cutPage?.key}`];
      if (cutPage !== undefined && parent && before?.pages[page.key] === undefined) {
        const parts = halvesOf(parent, start - size.gap / 2);
        [shot.starts.pages[cutPage.key], shot.starts.pages[page.key]] = parts;
      }
      const inPage = page.signs.filter((sign) => sign !== over && sign !== missing);
      for (let i = inPage.length; i < ROOM; i++) {
        const place: Place = [holeAt(end, holeWidth, i), y];
        shot.holes[`${page.key} ${i}`] = tile(place, holeWidth, signHeight);
      }
      let at = first;
      for (const [i, sign] of page.signs.entries()) {
        at += pagesOfRows(page.pages[i] ?? page).length;
        if (sign === missing) {
          continue;
        }
        const x = left(at) - size.gap / 2;
        const up = sign === over ? size.signs : 0;
        const own = tile([x - signWidth / 2, y - up], signWidth, signHeight, {
          light: lit(light.signs(sign)),
        });
        const row = shot.rows[sign];
        shot.signs[sign] = own;
        if (sign === fresh && row !== undefined) {
          shot.starts.signs[sign] = onNumber(sign, row);
        }
        const post: Wire = {
          start: [x, y - up + signHeight / 2],
          end: [x, bottom],
          light: own.light,
          strength: 1,
        };
        shot.posts[sign] = post;
      }
      first += count;
    }
  }
  return shot;
}

/** A sign that lies exactly on the number of its row, with a number of the same size. */
function onNumber(sign: number, { start, words }: Row): Tile {
  const height = words.number / ON_SIGN;
  const width = SIGN * height;
  const [from, to] = edgesOf(
    label("number", [0, 0], `${sign}`, "text", "count", { size: words.number }),
  );
  const middle = start[0] + words.end - (to - from) / 2;
  return tile([middle - width / 2, start[1]], width, height, { light: 1, loose: 1, strength: 0 });
}
