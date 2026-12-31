/**
 * A tile: a box with words on it, for example a row of a table, a half of a pair
 * or the name of a column at the edge of a grid. A tile can change its form while
 * it moves: `mixAll` in `motion.ts` mixes two tiles with the same columns.
 *
 * Pure: no graphics, no DOM.
 */
import { type Label, type Paint, type Place, type Surface, shifted } from "./drawing";
import { mix, mixAll, smooth, within } from "./motion";
import { type Radii, roundedBox } from "./outline";
import { type Column, cells } from "./table";

export interface Tile<Name extends string> {
  /** The upper left corner. */
  readonly at: Place;
  readonly size: readonly [width: number, height: number];
  readonly radii: Radii;
  /** The words, with their places from the left side and from the middle of the height. */
  readonly columns: readonly Column<Name>[];
  /** If the tile is a part of a larger one: the box of all of it. The light lies on the whole box. */
  readonly whole?: { readonly at: Place; readonly size: readonly [width: number, height: number] };
}

/** The values that the columns of a tile show. */
export type Values<Name extends string> = Readonly<Record<Name, string | number>>;

/** How a tile looks at a moment. */
export interface Look<Tone extends string> {
  readonly tone: Tone;
  readonly light: number;
  /** From 0 (not there) to 1. */
  readonly strength: number;
  /** From 0 to 1: the tile is taken away, and an empty place stays. */
  readonly gone?: number;
}

/** The tones that each picture with tiles has. */
type Ground = "empty" | "dark" | "text" | "muted";

/** The words on an empty place are weaker than the words on a tile. They say what is missing. */
const MISSING = 0.85;

export const middleOf = ({ at, size }: Tile<string>): number => at[1] + size[1] / 2;
export const outlineOf = ({ at, size, radii }: Tile<string>): readonly Place[] =>
  roundedBox(shifted(at, size[0] / 2, size[1] / 2), size, radii);

/** The surfaces and the words of one tile. */
export function drawTile<Name extends string, Tone extends string>(
  key: string,
  tile: Tile<Name>,
  values: Values<Name>,
  { tone, light, strength, gone = 0 }: Look<Tone>,
): {
  readonly surfaces: readonly Surface<Tone | Ground>[];
  readonly labels: readonly Label<Tone | Ground>[];
} {
  const outline = outlineOf(tile);
  const whole = tile.whole === undefined ? {} : { whole: outlineOf({ ...tile, ...tile.whole }) };
  const words = (from: string, paint: Paint<Ground> | null, share: number) =>
    share <= 0
      ? []
      : cells(from, tile.columns, values, [tile.at[0], middleOf(tile)], light).map((word) => ({
          ...word,
          parts: paint === null ? word.parts : word.parts.map((part) => ({ ...part, tone: paint })),
          strength: word.strength * share * strength,
        }));
  // The words change their color in the middle of the way, when the tile is between bright and empty.
  const missing = gone > 0.5;
  return {
    surfaces: [
      ...(gone > 0
        ? [{ key: `${key}-empty`, outline, tone: "empty" as const, light: 0, strength }]
        : []),
      ...(gone < 1
        ? [{ key, outline, ...whole, tone, light, strength: strength * (1 - gone) }]
        : []),
    ],
    labels: words(key, missing ? "muted" : null, missing ? MISSING * (2 * gone - 1) : 1 - 2 * gone),
  };
}

/**
 * A tile on its way to another one: to the side first, and then up or down. So
 * tiles that go from a column of rows into rows do not go over each other.
 */
export function bySide<Name extends string>(
  from: Tile<Name>,
  to: Tile<Name>,
  way: number,
): Tile<Name> {
  const [aside, up] = [smooth(within(way, 0, 0.5)), smooth(within(way, 0.5, 1))];
  const tile = mixAll(from, to, aside);
  return {
    ...tile,
    at: [tile.at[0], mix(from.at[1], to.at[1], up)],
    size: [tile.size[0], mix(from.size[1], to.size[1], up)],
  };
}

/** A tile on its way into one high tile, and how strong its words are. */
export interface Melting<Name extends string> {
  readonly tile: Tile<Name>;
  readonly words: number;
}

/** Two parts of a surface lie a little on each other, so that no thin line of the ground is between them. */
const OVERLAP = 0.3;

/**
 * Tiles with equal words that stand below each other, on their way to one high
 * tile: `melt` goes from 0 to 1. First the space between them closes. Then the
 * words of the first tile go to the middle, and the other words are gone. So no
 * edge crosses a word.
 */
export function meltDown<Name extends string>(
  tiles: readonly Tile<Name>[],
  melt: number,
): readonly Melting<Name>[] {
  const [first, last] = [tiles[0], tiles.at(-1)];
  if (first === undefined || last === undefined || tiles.length === 1) {
    return tiles.map((tile) => ({ tile, words: 1 }));
  }
  const [top, bottom] = [first.at[1], last.at[1] + last.size[1]];
  const share = (bottom - top) / tiles.length;
  const closed = within(melt, 0, 0.5);
  const moved = smooth(within(melt, 0.45, 1));
  return tiles.map((tile, i) => {
    const upper = mix(tile.at[1], top + i * share, closed);
    const lower = mix(tile.at[1] + tile.size[1], top + (i + 1) * share, closed);
    const height = lower - upper + (i === tiles.length - 1 ? 0 : OVERLAP * closed);
    const [open, shut] = [1, 1 - closed];
    const [up, down] = [i === 0 ? open : shut, i === tiles.length - 1 ? open : shut];
    const [a, b, c, d] = tile.radii;
    // From the middle of this part to the middle of its words.
    const middle = mix((upper + lower) / 2, (top + bottom) / 2, moved) - (upper + height / 2);
    return {
      tile: {
        ...tile,
        at: [tile.at[0], upper],
        size: [tile.size[0], height],
        radii: [a * up, b * up, c * down, d * down],
        columns: tile.columns.map((column) => ({ ...column, down: column.down + middle })),
        whole: {
          at: [tile.at[0], mix(upper, top, closed)],
          size: [tile.size[0], mix(height, bottom - top, closed)],
        },
      },
      words: i === 0 ? 1 : 1 - smooth(within(melt, 0.15, 0.5)),
    };
  });
}
