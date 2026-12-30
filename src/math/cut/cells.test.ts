import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { areaOf } from "../../test/area";
import { rowOutline } from "../table";
import { type CellRow, drawCells } from "./cells";
import { cellOf, middleOf, PAD, pilotRow, type Span, TALL, WIDE } from "./form";
import type { PilotColumn } from "./table";
import type { Word } from "./words";

const COLUMNS = ["name", "base", "id"] as const satisfies readonly PilotColumn[];
const LEFT = 5;
const form = fc.constantFrom(WIDE, TALL);
const share = fc.oneof(fc.constantFrom(0, 1), between(0, 1));
const perColumn = <T>(value: fc.Arbitrary<T>) => fc.record({ name: value, base: value, id: value });
const lights = perColumn(share);
const whole = fc.constantFrom(0, 1);

const still = (text: string): Word => ({ text, strength: 1 });
const WORDS = { name: still("Ada"), base: still("Oslo"), id: still("10") };
const spanOf = (i: number): Span => [i * 8, i * 8 + 7];
const rowsOf = (all: readonly CellRow<PilotColumn>["light"][]): readonly CellRow<PilotColumn>[] =>
  all.map((light, i) => ({ key: `row-${i}`, span: spanOf(i), words: WORDS, light, strength: 1 }));
const sizeOf = (outline: readonly (readonly [number, number])[]) => {
  const [xs, ys] = [outline.map(([x]) => x), outline.map(([, y]) => y)];
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] as const;
};

describe("rows with a light for each cell", () => {
  test.prop([form, fc.array(lights, { minLength: 1, maxLength: 4 })])(
    "have the form of a row, whatever the lights are",
    (places, all) => {
      const row = pilotRow(places, places.open, "id", 0);
      const { surfaces } = drawCells(rowsOf(all), row, LEFT, "pilot");
      // Cells beside each other with the same light in each row are one surface.
      const edges = [
        all.some((light) => light.name !== light.base),
        all.some((light) => light.base !== light.id),
      ].filter(Boolean).length;
      for (const i of all.keys()) {
        const own = surfaces.filter(({ key }) => key.startsWith(`row-${i}-`));
        expect(own).toHaveLength(1 + edges);
        const area = own.reduce((sum, { outline }) => sum + areaOf(outline), 0);
        const height = spanOf(i)[1] - spanOf(i)[0];
        const right = rowOutline([LEFT, middleOf(spanOf(i))], { ...row, height }, "right");
        // Two cells lie on each other a little, so there is never a space between them.
        const extra = area - areaOf(right);
        expect(extra).toBeGreaterThan(-1e-6);
        expect(extra).toBeLessThan(edges * height * 0.31 + 1e-6);
      }
    },
  );

  test.prop([form, lights])(
    "have the light of the cell in which a word stands",
    (places, light) => {
      const row = pilotRow(places, places.open, "id", 0);
      const { surfaces, labels } = drawCells(rowsOf([light]), row, LEFT, "pilot");
      for (const column of COLUMNS) {
        const word = labels.find(({ key }) => key === `row-0-${column}`);
        // The last surface with this place is the one that shows.
        const under = surfaces
          .filter(({ outline }) => {
            const [left, right] = sizeOf(outline);
            return (word?.at[0] ?? 0) > left && (word?.at[0] ?? 0) < right;
          })
          .at(-1);
        expect(under?.light).toBe(light[column]);
      }
    },
  );
});

describe("cells that melt", () => {
  test.prop([form, perColumn(whole), fc.integer({ min: 2, max: 3 })])(
    "are one high cell, and the other columns keep their space between the rows",
    (places, melt, count) => {
      const row = pilotRow(places, places.open, "id", 0);
      const light = { name: melt.name, base: melt.base, id: melt.id };
      const all = Array.from({ length: count }, () => light);
      const { surfaces, labels } = drawCells(rowsOf(all), row, LEFT, "pilot", (name) => melt[name]);
      const bottom = spanOf(count - 1)[1];
      for (const column of COLUMNS) {
        const [start, end] = cellOf(row, column, LEFT, PAD);
        // The height of the picture that this column covers, at a place inside of the cell.
        const x = (start + end) / 2;
        const covered = surfaces
          .map(({ outline }) => sizeOf(outline))
          .filter(([left, right]) => x > left && x < right)
          .map(([, , top, low]) => low - top)
          .reduce((sum, height) => sum + height, 0);
        const words = labels.filter(
          ({ key, strength }) => key.endsWith(`-${column}`) && strength > 0,
        );
        if (melt[column] === 1) {
          expect(covered).toBeGreaterThan(bottom - 1e-6);
          expect(words).toHaveLength(1);
          const flat = drawCells(rowsOf([light]), row, LEFT, "pilot").labels;
          const low = flat.find(({ key }) => key === `row-0-${column}`)?.at[1] ?? 0;
          expectClose((words[0]?.at[1] ?? 0) - low + middleOf(spanOf(0)) + 100, bottom / 2 + 100);
        } else {
          expectClose(covered, count * 7);
          expect(words).toHaveLength(count);
        }
      }
    },
  );

  test.prop([form, fc.integer({ min: 2, max: 3 })])(
    "are one closed surface when all columns have melted",
    (places, count) => {
      const row = pilotRow(places, places.open, "id", 0);
      const all = Array.from({ length: count }, () => ({ name: 1, base: 1, id: 1 }));
      const { surfaces } = drawCells(rowsOf(all), row, LEFT, "pilot", () => 1);
      const height = spanOf(count - 1)[1];
      const one = rowOutline([LEFT, height / 2], { ...row, height }, "right");
      const area = surfaces.reduce((sum, { outline }) => sum + areaOf(outline), 0);
      // The rows lie on each other a little, and only the corners of the one surface are round.
      expect(area).toBeGreaterThan(areaOf(one) - 1e-6);
      expect(area).toBeLessThan(areaOf(one) + (count - 1) * 0.31 * row.width);
      surfaces.slice(1).forEach(({ outline }) => {
        const [left, , top] = sizeOf(outline);
        expect(outline.some(([x, y]) => x - left < 1e-6 && y - top < 1e-6)).toBe(true);
      });
    },
  );

  test.prop([form, perColumn(share), fc.integer({ min: 1, max: 3 })])(
    "never leave the place of the rows, and show nothing of a melted cell beside it",
    (places, melt, count) => {
      const row = pilotRow(places, places.open, "id", 0);
      const all = Array.from({ length: count }, () => ({ name: 1, base: 1, id: 1 }));
      const { surfaces } = drawCells(rowsOf(all), row, LEFT, "pilot", (name) => melt[name]);
      for (const { key, outline } of surfaces) {
        const [left, right, top, low] = sizeOf(outline);
        expect(left > LEFT - 1e-6 && right < LEFT + row.width + 1e-6).toBe(true);
        expect(top > -1e-6 && low < spanOf(count - 1)[1] + 1e-6).toBe(true);
        const first = key.split("-").at(-1) as PilotColumn;
        const next = surfaces.find((other) => sizeOf(other.outline)[0] > left + 1e-6);
        const beside = next?.key.split("-").at(-1) as PilotColumn | undefined;
        // One of the two columns has closed the space between the rows, and the other one has not.
        if (beside !== undefined && Math.min(melt[first], 0.5) !== Math.min(melt[beside], 0.5)) {
          expect(right).toBeLessThan(cellOf(row, beside, LEFT, PAD)[0] + 1e-6);
        }
      }
    },
  );
});
