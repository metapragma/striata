import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { type Box, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { areaOf } from "../../test/area";
import { outsideOf } from "../../test/picture";
import { model, ROWS, type SquaresParams } from "./math";

const params: fc.Arbitrary<SquaresParams> = fc.record({
  rows: fc.nat(ROWS.length - 1),
  bend: fc.oneof(fc.constantFrom(0, 1), between(0, 1)),
  side: fc.oneof(fc.constantFrom(0, 1), between(0, 1)),
  tint: fc.nat(1),
  pick: fc.nat(6),
  guess: fc.oneof(fc.constantFrom(-1, 0), fc.integer({ min: -1, max: 99 })),
});

/** The two forms of the picture. */
const formsOf = (p: SquaresParams) => [model(p).drawing, model(p).tall];

const range = (values: readonly number[]): number => Math.max(...values) - Math.min(...values);
const column = ({ at }: Box<string>): number => at[0];
const line = ({ at }: Box<string>): number => at[1];

describe("the odd numbers", () => {
  test.prop([params])("have a sum that is a square", (p) => {
    const m = model(p);
    expect(m.rows).toBe(ROWS[p.rows]);
    expect(m.odd.reduce((sum, n) => sum + n, 0)).toBe(m.rows ** 2);
    expect(m.cells).toBe(m.rows ** 2);
    expect(m.drawing.boxes).toHaveLength(m.cells);
  });

  test.prop([params])("without a bend, they are the cells of the rows", (p) => {
    const m = model({ ...p, bend: 0 });
    const lines = [...new Set(m.drawing.boxes.map(line))].sort((a, b) => a - b);
    expect(lines.map((y) => m.drawing.boxes.filter((box) => line(box) === y).length)).toEqual(
      m.odd,
    );
  });

  test.prop([params])("with a full bend, the cells fill a square one time", (p) => {
    const m = model({ ...p, bend: 1 });
    const step = range(m.drawing.boxes.map(column)) / (m.rows - 1);
    expectClose(range(m.drawing.boxes.map(line)) / (m.rows - 1), step);
    const left = Math.min(...m.drawing.boxes.map(column));
    const top = Math.min(...m.drawing.boxes.map(line));
    const places = m.drawing.boxes.map((box) => {
      const [i, j] = [(column(box) - left) / step, (line(box) - top) / step];
      expectClose(i + 1, Math.round(i) + 1);
      expectClose(j + 1, Math.round(j) + 1);
      return `${Math.round(i)},${Math.round(j)}`;
    });
    expect(new Set(places).size).toBe(m.cells);
  });
});

describe("the picture", () => {
  test.prop([params])("shows the same in both forms, and stays inside of them", (p) => {
    const [wide, tall] = formsOf(p);
    const shown = (drawing: typeof wide) => ({
      boxes: drawing?.boxes.map(({ tone }) => tone),
      surfaces: drawing?.surfaces.map(({ key, light }) => [key, light]),
      labels: drawing?.labels.map(({ key, parts }) => [key, parts]),
      areas: drawing?.areas.map(({ set }) => set),
    });
    expect(shown(tall)).toEqual(shown(wide));
    expect(outsideOf(model(p).drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(model(p).tall, 40)).toEqual([]);
  });

  test.prop([params])("has the numbers of the parts that it draws", (p) => {
    for (const { boxes, surfaces, labels, areas, lines } of formsOf({ ...p, bend: 0, side: 1 })) {
      const said = (key: string): number =>
        Number(labels.filter((item) => item.key === key).map(wordsOf)[0]);
      expect(said("cells")).toBe(boxes.length);
      // The bar for the side has one part more than lines.
      expect(surfaces.map(({ key }) => key)).toEqual(["side"]);
      expect(said("length")).toBe(lines.length + 1);
      areas.forEach(({ corners }, i) => {
        const [top, bottom] = [Math.min, Math.max].map((end) => end(...corners.map(([, y]) => y)));
        const inRow = boxes.filter((box) => line(box) > (top ?? 0) && line(box) < (bottom ?? 0));
        expect(said(`odd-${i + 1}`)).toBe(inRow.length);
      });
    }
  });

  test.prop([params])("points at the row of the click, and a second click takes it away", (p) => {
    const m = model(p);
    for (const area of m.drawing.areas) {
      const next = model({ ...p, ...area.set });
      expect(next.picked === null).toBe(area.pressed);
      if (next.picked !== null) {
        expect(`Row ${next.picked.row}`).toBe(area.label);
        // Only this row is bright.
        const bright = next.drawing.boxes.filter((box) => box.tone === "cell");
        expect(bright).toHaveLength(next.picked.cells);
      }
    }
  });

  test.prop([params])("has an area for a click around the cells of each row", (p) => {
    for (const bend of [0, 1]) {
      const m = model({ ...p, bend });
      const cell = areaOf(m.drawing.areas[0]?.corners ?? []);
      expect(m.drawing.areas).toHaveLength(m.rows);
      m.drawing.areas.forEach((area, i) => {
        expectClose(areaOf(area.corners), cell * (m.odd[i] ?? 0));
      });
    }
  });

  test.prop([params])("draws the side of the square as long as the square", (p) => {
    for (const { boxes, surfaces, lines } of formsOf({ ...p, bend: 1, side: 1 })) {
      const side = surfaces.find((item) => item.key === "side");
      const size = boxes[0]?.size[0] ?? 0;
      const length = range(side?.outline.map(([x]) => x) ?? []);
      const square = range(boxes.map(column));
      expect(length).toBeGreaterThan(square + size);
      expect(length).toBeLessThan(square + 1.5 * size);
      // The lines divide the side into one part for each row of the square.
      expect(lines).toHaveLength((ROWS[p.rows] ?? 0) - 1);
    }
    for (const { surfaces } of formsOf({ ...p, side: 0 })) {
      expect(surfaces).toEqual([]);
    }
  });

  test.prop([params])("shows the answer only if there is one", (p) => {
    const shown = model(p).drawing.labels.filter((item) => item.key === "guess");
    expect(shown.map((item) => item.parts[0]?.text)).toEqual(
      p.guess < 0 ? [] : [`your answer: ${p.guess}`],
    );
  });
});
