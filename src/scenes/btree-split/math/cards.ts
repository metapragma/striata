/**
 * The tree as a book draws it: each page of signs is a card with four places,
 * and a line goes from the space beside a sign to the page below it.
 */
import type { Place } from "../../../math/drawing";
import { mix } from "../../../math/motion";
import type { Shot, Tile, Wire } from "./shot";
import { type Draft, placeIn, tile } from "./stand";
import { floorsOf, type Page, pagesOfRows, pathTo, ROOM } from "./tree";

const ROWS = { left: -20.4, top: 12.6, width: 15.2, height: 5.7, gap: 2.2 };
const SIGNS = { width: 6.9, height: 5.6, edge: 0.75 };
const CARD = {
  width: ROOM * SIGNS.width + (ROOM + 1) * SIGNS.edge,
  height: SIGNS.height + 2 * SIGNS.edge,
};
/** From one floor to the next one, and from the lowest signs to the rows. */
const FLOOR = 16.6;
const FIRST_FLOOR = -3.6;

/** `id`: the row that the person looks for, or null. The pages on the way to it are bright. */
export function asCards(tree: Page, id: number | null): Shot {
  const way = new Set(id === null ? [] : pathTo(tree, id).map(({ key }) => key));
  const lit = (key: string): number => (way.has(key) ? 1 : 0);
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
  /** The upper middle of each page. A line from above ends there. */
  const heads = new Map<string, Place>();
  for (const [p, page] of pagesOfRows(tree).entries()) {
    const corner: Place = [ROWS.left + p * (ROWS.width + ROWS.gap), ROWS.top];
    heads.set(page.key, [corner[0] + ROWS.width / 2, ROWS.top]);
    const more = { tab: 1.38 * ROWS.height };
    for (let i = 0; i < ROOM; i++) {
      shot.places[`${page.key} ${i}`] = placeIn(corner, ROWS.width, ROWS.height, i, more);
    }
    for (const [i, row] of page.rows.entries()) {
      const light = row === id ? 1 : 0;
      shot.rows[row] = placeIn(corner, ROWS.width, ROWS.height, i, { ...more, light });
    }
  }
  for (const [floor, pages] of floorsOf(tree).entries()) {
    const y = FIRST_FLOOR - floor * FLOOR;
    for (const page of pages) {
      const below = page.pages.map(({ key }) => heads.get(key)?.[0] ?? 0);
      const middle = mix(below[0] ?? 0, below.at(-1) ?? 0, 0.5);
      const left = middle - CARD.width / 2;
      heads.set(page.key, [middle, y - CARD.height / 2]);
      shot.pages[page.key] = tile([left, y], CARD.width, CARD.height);
      const place = (i: number, light = 0): Tile =>
        tile([left + SIGNS.edge + i * (SIGNS.width + SIGNS.edge), y], SIGNS.width, SIGNS.height, {
          light,
        });
      for (let i = page.signs.length; i < ROOM; i++) {
        shot.holes[`${page.key} ${i}`] = place(i);
      }
      for (const [i, sign] of page.signs.entries()) {
        shot.signs[sign] = place(i, lit(page.key));
      }
      for (const [i, { key }] of page.pages.entries()) {
        const wire: Wire = {
          start: [left + SIGNS.edge / 2 + i * (SIGNS.width + SIGNS.edge), y + CARD.height / 2],
          end: heads.get(key) ?? [0, 0],
          light: lit(page.key) * lit(key),
          strength: 1,
        };
        shot.links[key] = wire;
      }
    }
  }
  return shot;
}
