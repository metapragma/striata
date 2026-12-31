import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose, expectCloseVector } from "../test/approx";
import { between, real } from "../test/arbitraries";
import { boxOf } from "../test/picture";
import { type Label, type Surface, typeset } from "./drawing";
import { bySide, drawTile, meltDown, middleOf, outlineOf, type Tile } from "./tile";

const share = fc.oneof(fc.constantFrom(0, 1), between(0, 1));
const tile: fc.Arbitrary<Tile<"word">> = fc
  .record({
    x: real(50),
    y: real(50),
    width: between(5, 40),
    height: between(4, 20),
    round: between(0, 2),
  })
  .map(({ x, y, width, height, round }) => ({
    at: [x, y] as const,
    size: [width, height] as const,
    radii: [round, 0, 0, round] as const,
    columns: [{ name: "word", x: 1, anchor: "start", style: "value", size: 3, down: 1, headUp: 0 }],
  }));

const drawingOf = (surfaces: readonly Surface<string>[], labels: readonly Label<string>[]) => ({
  boxes: [],
  surfaces,
  lines: [],
  dots: [],
  labels,
  areas: [],
});
const looks = { tone: "own", light: 1, strength: 1 } as const;
const draw = (own: Tile<"word">, gone = 0) =>
  drawTile<"word", string>("tile", own, { word: "Ada" }, { ...looks, gone });

describe("drawTile", () => {
  test.prop([tile])("draws the box of the tile, and its word inside", (own) => {
    const { surfaces, labels } = draw(own);
    const box = boxOf(drawingOf(surfaces, labels), "tile");
    expectClose(box.left + 100, own.at[0] + 100);
    expectClose(box.top + 100, own.at[1] + 100);
    expectClose(box.right + 100, own.at[0] + own.size[0] + 100);
    expectClose(box.bottom + 100, own.at[1] + own.size[1] + 100);
    expect(labels.map(({ key }) => key)).toEqual(["tile-word"]);
    const [{ x, down } = { x: 0, down: 0 }] = own.columns;
    // The word starts at its place from the left side, on its line below the middle.
    const place = [own.at[0] + x, own.at[1] + own.size[1] / 2 + down] as const;
    const word = typeset("word", place, "Ada", "dark", "value", { anchor: "start", size: 3 });
    expectClose((labels[0]?.at[0] ?? 0) + 100, word.at[0] + 100);
    expectClose((labels[0]?.at[1] ?? 0) + 100, word.at[1] + 100);
  });

  test.prop([tile, share])("leaves an empty place when it goes away", (own, gone) => {
    const { surfaces, labels } = draw(own, gone);
    expect(surfaces.map(({ key, strength }) => [key, strength])).toEqual([
      ...(gone > 0 ? [["tile-empty", 1]] : []),
      ...(gone < 1 ? [["tile", 1 - gone]] : []),
    ]);
    // A word on a tile is dark, and a word on an empty place is muted. In between, no word is there.
    for (const { parts, strength } of labels) {
      expect(parts.map(({ tone }) => tone)).toEqual([gone > 0.5 ? "muted" : "dark"]);
      expect(strength).toBeLessThanOrEqual(Math.abs(1 - 2 * gone) + 1e-9);
    }
    expect(labels).toHaveLength(gone === 0.5 ? 0 : 1);
  });

  test.prop([tile])("keeps the word on an empty place easy to read, but weaker", (own) => {
    const [on, off] = [draw(own), draw(own, 1)].map(({ labels }) => labels[0]?.strength ?? 0);
    expect(off).toBeLessThan(on ?? 0);
    expect(off).toBeGreaterThan(0.7 * (on ?? 0));
  });

  test.prop([tile, tile])(
    "puts the light on the whole box, if the tile is a part of it",
    (own, all) => {
      const [surface] = draw({ ...own, whole: { at: all.at, size: all.size } }).surfaces;
      expect(surface?.outline).toEqual(outlineOf(own));
      expect(surface?.whole).toEqual(outlineOf({ ...all, radii: own.radii }));
      expect(draw(own).surfaces[0]).not.toHaveProperty("whole");
    },
  );
});

describe("bySide", () => {
  test.prop([tile, tile, share])("goes to the side first, and then up or down", (from, to, way) => {
    const numbersOf = ({ at, size }: Tile<"word">) => [at[0], size[0], at[1], size[1]];
    expectCloseVector(numbersOf(bySide(from, to, 0)), numbersOf(from));
    expectCloseVector(numbersOf(bySide(from, to, 1)), numbersOf(to));
    const now = numbersOf(bySide(from, to, way));
    // In the first half, only the place from the left and the width change. In the second half, only the other two.
    if (way <= 0.5) {
      expectCloseVector(now.slice(2), numbersOf(from).slice(2));
    } else {
      expectCloseVector(now.slice(0, 2), numbersOf(to).slice(0, 2));
    }
  });
});

describe("meltDown", () => {
  /** Some tiles below each other, with a space between them. */
  const column = fc
    .tuple(tile, fc.array(between(4, 20), { minLength: 1, maxLength: 5 }), between(0, 3))
    .map(([first, heights, space]) =>
      heights.map((height, i): Tile<"word"> => {
        const down = heights.slice(0, i).reduce((sum, h) => sum + h + space, 0);
        return { ...first, at: [first.at[0], first.at[1] + down], size: [first.size[0], height] };
      }),
    );
  /** The baseline of the word of a tile. */
  const wordOf = (own: Tile<"word">): number => middleOf(own) + (own.columns[0]?.down ?? 0);

  test.prop([column])("changes nothing at the start", (tiles) => {
    const start = meltDown(tiles, 0);
    start.forEach(({ tile: own, words }, i) => {
      const before = tiles[i] as Tile<"word">;
      expect(words).toBe(1);
      expect(own.radii).toEqual(before.radii);
      expectClose(own.at[1] + 200, before.at[1] + 200);
      expectClose(own.size[1], before.size[1]);
      expectClose(wordOf(own) + 200, wordOf(before) + 200);
    });
  });

  test.prop([column])("gives one box with one word in its middle", (tiles) => {
    const end = meltDown(tiles, 1);
    const [top, bottom] = [
      tiles[0]?.at[1] ?? 0,
      (tiles.at(-1)?.at[1] ?? 0) + (tiles.at(-1)?.size[1] ?? 0),
    ];
    expect(end.map(({ words }) => words)).toEqual(tiles.map((_, i) => (i === 0 ? 1 : 0)));
    expectClose(wordOf((end[0] as (typeof end)[0]).tile) + 200, (top + bottom) / 2 + 1 + 200);
    end.forEach(({ tile: own }, i) => {
      // Each part reaches the next one, and the parts cover all of the box.
      const next = end[i + 1]?.tile.at[1] ?? bottom;
      expect(own.at[1] + own.size[1]).toBeGreaterThanOrEqual(next - 1e-9);
      if (tiles.length > 1) {
        expectClose((own.whole?.at[1] ?? 0) + 200, top + 200);
        expectClose(own.whole?.size[1] ?? 0, bottom - top);
      }
      const [a, , , d] = own.radii;
      expect([a > 0, d > 0]).toEqual(
        (tiles[0]?.radii[0] ?? 0) > 0 ? [i === 0, i === end.length - 1] : [false, false],
      );
    });
  });

  test.prop([column, share])("keeps the upper and the lower edge at each moment", (tiles, melt) => {
    const now = meltDown(tiles, melt).map(({ tile: own }) => own);
    const [first, last] = [now[0], now.at(-1)] as [Tile<"word">, Tile<"word">];
    expectClose(first.at[1] + 200, (tiles[0]?.at[1] ?? 0) + 200);
    expectClose(
      last.at[1] + last.size[1] + 200,
      (tiles.at(-1)?.at[1] ?? 0) + (tiles.at(-1)?.size[1] ?? 0) + 200,
    );
  });

  test.prop([column, share])("has one word and no space when the word moves", (tiles, melt) => {
    const now = meltDown(tiles, melt);
    const [first] = now as [(typeof now)[0]];
    // The word leaves its place in its own part.
    const moves = Math.abs((first.tile.columns[0]?.down ?? 0) - 1) > 0.2;
    now.forEach(({ tile: own, words }, i) => {
      const next = now[i + 1]?.tile.at[1];
      if (next !== undefined) {
        const over = own.at[1] + own.size[1] - next;
        // A part lies a little on the next one, but never far.
        expect(over).toBeLessThanOrEqual(0.3 + 1e-9);
        if (moves) {
          expect(over).toBeGreaterThan(0);
        }
      }
      if (moves && i > 0) {
        expect(words).toBeLessThan(0.1);
      }
    });
  });

  it("has nothing to do with no tile", () => {
    expect(meltDown([], 0.5)).toEqual([]);
  });
});
