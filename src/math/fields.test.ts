import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expectClose } from "../test/approx";
import { between, real } from "../test/arbitraries";
import { edgesOf, type Place, type Surface, wordsOf } from "./drawing";
import { emptyPlace, fieldTile, rowName, type TileWords, wordsAt } from "./fields";

const places = fc.tuple(real(80), real(50));
const sizes = fc.tuple(between(10, 40), between(10, 40));
const parts = between(0, 1);
const words: fc.Arbitrary<TileWords> = fc.uniqueArray(
  fc.tuple(fc.constantFrom("int", "text", "R", "?"), between(3, 10), parts),
  { minLength: 1, maxLength: 3, selector: ([word]) => word },
);

/** The sides of a surface: left, right, top, bottom. All numbers are moved, so none is near 0. */
const FAR = 200;
function sidesOf({ outline }: Surface<string>) {
  const [xs, ys] = [outline.map(([x]) => x + FAR), outline.map(([, y]) => y + FAR)];
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}
const sidesAround = ([x, y]: Place, [width, height]: readonly [number, number]) => [
  x - width / 2 + FAR,
  x + width / 2 + FAR,
  y - height / 2 + FAR,
  y + height / 2 + FAR,
];
function expectSides(surface: Surface<string> | undefined, sides: readonly number[]) {
  expect(surface).toBeDefined();
  const drawn = surface === undefined ? [] : sidesOf(surface);
  sides.forEach((side, i) => {
    expectClose(drawn[i] ?? 0, side);
  });
}

describe("a tile of a record type", () => {
  test.prop([places, sizes, words, parts, parts, parts])(
    "is around its place, with its words in the middle",
    (at, size, all, light, strength, clash) => {
      const tile = fieldTile("tile", at, size, "set", all, { light, strength, clash });
      const [main, over] = tile.surfaces ?? [];
      expectSides(main, sidesAround(at, size));
      expectSides(over, sidesAround(at, size));
      expect([main?.tone, main?.light, main?.strength]).toEqual(["set", light, strength]);
      expect([over?.tone, over?.light]).toEqual(["clash", 1]);
      expectClose(over?.strength ?? 0, strength * clash);
      expect(tile.labels?.map(wordsOf)).toEqual(all.map(([text]) => text));
      tile.labels?.forEach((label, i) => {
        const [left, right] = edgesOf(label);
        expectClose((left + right) / 2 + FAR, at[0] + FAR);
        expectClose(label.strength, strength * (all[i]?.[2] ?? 0));
      });
    },
  );

  test.prop([places, sizes, parts, parts])(
    "has dark words if one of its two surfaces is bright",
    (at, size, light, clash) => {
      const { labels } = fieldTile("tile", at, size, "kept", [["R", 8, 1]], { light, clash });
      const isBright = light > 0.5 || clash > 0.5;
      expect(labels?.[0]?.parts.map(({ tone }) => tone)).toEqual([isBright ? "dark" : "text"]);
    },
  );

  test.prop([places, sizes, fc.integer({ min: 1, max: 4 })])(
    "is as round over many rows as in one row",
    (at, [width, row], rows) => {
      const cornerOf = (height: number, options: { readonly row?: number }) => {
        const [main] = fieldTile("tile", at, [width, height], "kept", [], options).surfaces ?? [];
        const [left, , top] = main === undefined ? [] : sidesOf(main);
        const upper = (main?.outline ?? [])
          .filter(([x]) => Math.abs(x + FAR - (left ?? 0)) < 1e-6)
          .map(([, y]) => y + FAR);
        return Math.min(...upper) - (top ?? 0);
      };
      const one = cornerOf(row, {});
      expect(one).toBeGreaterThan(0.1 * Math.min(row, width));
      expect(Math.abs(cornerOf(rows * row, { row }) - one)).toBeLessThan(1e-6);
    },
  );
});

describe("an absent field", () => {
  test.prop([places, sizes, parts])("is an empty place of the same size", (at, size, strength) => {
    const { surfaces, labels } = emptyPlace("place", at, size, strength);
    expectSides(surfaces?.[0], sidesAround(at, size));
    expect(surfaces).toMatchObject([{ key: "place", tone: "empty", light: 0, strength }]);
    expect(labels ?? []).toEqual([]);
  });
});

describe("words without a tile", () => {
  test.prop([places, between(3, 8), parts])(
    "have the middle of their lines at the place",
    (at, size, strength) => {
      const [one] = wordsAt("says", at, ["absent"], size, "text", strength).labels ?? [];
      const two = wordsAt("says", at, ["not", "known"], size, "text", strength).labels ?? [];
      const [first, second] = two.map((label) => label.at[1] + FAR);
      expect(two.map(wordsOf)).toEqual(["not", "known"]);
      expect(two.map((label) => label.strength)).toEqual([strength, strength]);
      expectClose(((first ?? 0) + (second ?? 0)) / 2, (one?.at[1] ?? 0) + FAR);
      expect((second ?? 0) - (first ?? 0)).toBeGreaterThan(size);
      for (const label of two) {
        const [left, right] = edgesOf(label);
        expectClose((left + right) / 2 + FAR, at[0] + FAR);
      }
    },
  );
});

describe("the name of a row", () => {
  test.prop([places, between(3, 8), parts])(
    "ends at its place, and its letters are around the middle of the row",
    (at, size, strength) => {
      const name = rowName("row", at, "city", "set", size, strength);
      expect([wordsOf(name), name.strength]).toEqual(["city", strength]);
      expectClose(edgesOf(name)[1] + FAR, at[0] + FAR);
      // The baseline is below the middle, by less than the height of a letter.
      expect(name.at[1]).toBeGreaterThan(at[1]);
      expect(name.at[1]).toBeLessThan(at[1] + 0.5 * size);
    },
  );
});
