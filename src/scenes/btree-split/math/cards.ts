/**
 * The tree as a book draws it: each page of signs is a card with a place for
 * each sign, and a line goes from the space beside a sign to the page below it.
 */
import type { Place } from "../../../math/drawing";
import { mix } from "../../../math/motion";
import type { Form } from "./places";
import type { Shot, Tile, Wire } from "./shot";
import { draft, placeIn, rowIn, tile } from "./stand";
import { floorsOf, type Page, pagesOfRows, pathTo, ROOM } from "./tree";

/** `id`: the row that the person looks for, or null. The pages on the way to it are bright. */
export function asCards({ cards }: Form, tree: Page, id: number | null): Shot {
  const { rows, sign } = cards;
  const way = new Set(id === null ? [] : pathTo(tree, id).map(({ key }) => key));
  const lit = (key: string): number => (way.has(key) ? 1 : 0);
  const shot = draft();
  /** The upper middle of each page. A line from above ends there. */
  const heads = new Map<string, Place>();
  for (const [p, page] of pagesOfRows(tree).entries()) {
    const x = cards.left + p * (rows.width + rows.gap);
    heads.set(page.key, [x + rows.width / 2, rows.top]);
    for (let i = 0; i < ROOM; i++) {
      shot.places[`${page.key} ${i}`] = placeIn(x, rows, i);
    }
    for (const [i, row] of page.rows.entries()) {
      shot.rows[row] = rowIn(x, rows, i, row === id ? 1 : 0);
    }
  }
  const step = sign.width + sign.edge;
  const [width, height] = [ROOM * step + sign.edge, sign.height + 2 * sign.edge];
  for (const [floor, pages] of floorsOf(tree).entries()) {
    const y = cards.first - floor * cards.floor;
    for (const page of pages) {
      const below = page.pages.map(({ key }) => heads.get(key)?.[0] ?? 0);
      const middle = mix(below[0] ?? 0, below.at(-1) ?? 0, 0.5);
      const left = middle - width / 2;
      heads.set(page.key, [middle, y - height / 2]);
      shot.pages[page.key] = tile([left, y], width, height);
      const place = (i: number, light = 0): Tile =>
        tile([left + sign.edge + i * step, y], sign.width, sign.height, { light });
      for (let i = page.signs.length; i < ROOM; i++) {
        shot.holes[`${page.key} ${i}`] = place(i);
      }
      for (const [i, number] of page.signs.entries()) {
        shot.signs[number] = place(i, lit(page.key));
      }
      for (const [i, { key }] of page.pages.entries()) {
        const wire: Wire = {
          start: [left + sign.edge / 2 + i * step, y + height / 2],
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
