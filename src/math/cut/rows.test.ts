import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose, isCloseVector } from "../../test/approx";
import { between, real } from "../../test/arbitraries";
import { areaOf } from "../../test/area";
import { edgesOf } from "../drawing";
import { cells, columnOf } from "../table";
import { cellOf, flightPart, orderFor, pilotRow, type Span, TALL, WIDE, wholeLeft } from "./form";
import { type Block, cutAt, drawBlock, keysOnWay } from "./rows";
import { PILOTS, type PilotColumn, TABLE, type TableRow } from "./table";

const COLUMNS = ["name", "base", "id"] as const satisfies readonly PilotColumn[];
const forms = fc.constantFrom(WIDE, TALL);
const column = fc.constantFrom(...COLUMNS);
const share = fc.oneof(fc.constantFrom(0, 1), between(0, 1));

describe("the places of a cut table", () => {
  test.prop([forms, column])("have the column at the cut beside the flights", (form, name) => {
    expect(orderFor(name).at(-1)).toBe(name);
    expect(new Set(orderFor(name))).toEqual(new Set(COLUMNS));
    const row = pilotRow(form, form.open, name, 0);
    expectClose(cellOf(row, name, 0)[1], row.width);
    // The whole table is in the middle of the picture, and its two parts touch.
    const flights = flightPart(form, form.open, name, 0, 0);
    expectClose(flights.left, wholeLeft(form) + row.width);
    expectClose(-wholeLeft(form), flights.left + flights.row.width);
  });

  test.prop([forms, column, share])(
    "never have a space between the parts while the flights get a copy",
    (form, name, own) => {
      const pilots = pilotRow(form, form.open, name, 0);
      const flights = flightPart(form, form.open, name, own, 0);
      expectClose(flights.left, wholeLeft(form) + pilots.width);
      // The words of a flight only go to the side, to make room for the copy.
      const before = flightPart(form, form.open, name, 0, 0).row;
      for (const other of ["code", "day"] as const) {
        expect(columnOf(flights.row, other).x).toBeGreaterThanOrEqual(columnOf(before, other).x);
      }
    },
  );

  test.prop([forms, column, share, share])(
    "have room between the words of a row",
    (form, name, own, apart) => {
      for (const rows of [form.open, form.dense]) {
        const flights = flightPart(form, rows, name, own, apart);
        const words = [
          ...PILOTS.map((pilot) =>
            cells("pilot", pilotRow(form, rows, name, apart).columns, pilot, [0, 0], 1),
          ),
          ...(own === 1
            ? TABLE.map((row) => cells("flight", flights.row.columns, row, [0, 0], 1))
            : []),
        ];
        for (const row of words) {
          row.slice(1).forEach((word, i) => {
            const before = row[i];
            expect(
              before === undefined ? 0 : edgesOf(word)[0] - edgesOf(before)[1],
            ).toBeGreaterThan(0.9);
          });
        }
      }
    },
  );
});

describe("a cut", () => {
  test.prop([between(0, 3)])("goes one step after the other", (progress) => {
    const { melt, own, apart } = cutAt(progress);
    expect(own > 0 ? melt : 1).toBe(1);
    expect(apart > 0 ? own : 1).toBe(1);
  });

  it("starts with one table and ends with two parts", () => {
    expect(cutAt(0)).toEqual({ melt: 0, own: 0, apart: 0 });
    expect(cutAt(3)).toEqual({ melt: 1, own: 1, apart: 1 });
  });
});

describe("the words that go to the flights", () => {
  test.prop([forms, column, real(80), real(80), real(40)])(
    "go from the pilots to the place of the same word in a flight",
    (form, name, from, to, y) => {
      const key = columnOf(flightPart(form, form.open, name, 1, 0).row, name);
      const ways = [{ key: "way", word: TABLE[0]?.[name] ?? "", from, to, y, light: 1 }];
      const [start, end] = [from, to].map(
        (x) => cells("cell", [{ ...key, x: 0 }], TABLE[0] as TableRow, [x, y], 1)[0],
      );
      const [first, last] = [1e-9, 1 - 1e-9].map((own) => keysOnWay(key, ways, own)[0]);
      // A small share of the way is a small distance, also from a place near 0.
      expect(isCloseVector(first?.at ?? [], start?.at ?? [], 0, 1e-6)).toBe(true);
      expect(isCloseVector(last?.at ?? [], end?.at ?? [], 0, 1e-6)).toBe(true);
      expect(last).toMatchObject({ parts: end?.parts, size: end?.size, strength: end?.strength });
      expect(first?.strength).toBe(0);
      // Before and after, the words are a part of a row.
      expect([...keysOnWay(key, ways, 0), ...keysOnWay(key, ways, 1)]).toEqual([]);
    },
  );

  test.prop([forms, column, share])(
    "show a word only when it does not lie on the word that it comes from",
    (form, name, own) => {
      const pilots = pilotRow(form, form.open, name, 0);
      const flights = flightPart(form, form.open, name, 1, 0);
      const key = columnOf(flights.row, name);
      const from = wholeLeft(form) + columnOf(pilots, name).x;
      const ways = TABLE.map((item, j) => {
        const to = flights.left + key.x;
        return { key: `key-${j}`, word: item[name], from, to, y: j, light: 1 };
      });
      for (const word of keysOnWay(key, ways, own)) {
        const [left, right] = edgesOf(word);
        expect(word.strength < 0.1 || left - from >= 0.95 * (right - left)).toBe(true);
      }
    },
  );
});

describe("rows that melt", () => {
  const row = pilotRow(WIDE, WIDE.open, "id", 0);
  const blockOf = (count: number, melt: number): Block<PilotColumn> => {
    const spans = Array.from({ length: count }, (_, i): Span => [i * 8, i * 8 + 7]);
    return {
      key: "block",
      rows: spans.map((span) => ({ span, words: { name: "Ada", base: "Oslo", id: 10 }, light: 1 })),
      one: [0, (count - 1) * 8 + 7],
      melt,
    };
  };

  test.prop([fc.integer({ min: 1, max: 4 }), share])(
    "never leave their place, and are one surface at the end",
    (count, melt) => {
      const { surfaces, labels } = drawBlock(blockOf(count, melt), row, 5, "pilot");
      const places = surfaces.flatMap(({ outline }) => outline);
      const bottom = (count - 1) * 8 + 7;
      for (const [x, y] of places) {
        expect(x >= 5 - 1e-9 && x <= 5 + row.width + 1e-9).toBe(true);
        expect(y >= -1e-9 && y <= bottom + 1e-9).toBe(true);
      }
      expect(surfaces).toHaveLength(count);
      if (melt === 1) {
        // The parts have no space between them, and only the words of one row are there.
        const area = surfaces.reduce((sum, { outline }) => sum + areaOf(outline), 0);
        const corners = (2 - Math.PI / 2) * row.radius ** 2;
        expect(area).toBeGreaterThan(row.width * bottom - corners - 0.01);
        const shown = labels.filter(({ strength }) => strength > 0);
        expect(shown.map(({ key }) => key)).toEqual(
          row.columns.map(({ name }) => `block-0-${name}`),
        );
      }
      if (melt === 0) {
        surfaces.forEach(({ outline }, i) => {
          const ys = outline.map(([, y]) => y);
          expectClose(Math.min(...ys) + 100, i * 8 + 100);
          expectClose(Math.max(...ys) + 100, i * 8 + 107);
        });
        expect(labels.every(({ strength }) => strength > 0)).toBe(true);
      }
    },
  );

  test.prop([
    fc.integer({ min: 1, max: 3 }),
    share,
    between(-40, 40),
    between(4, 8),
    between(2, 8),
  ])("keep their words on their own surface, also on a long way", (count, melt, top, high, one) => {
    const spans = Array.from(
      { length: count },
      (_, i): Span => [i * (high + 0.5), i * (high + 0.5) + high],
    );
    const words = { name: "Ada", base: "Oslo", id: 10 };
    const block = {
      key: "block",
      rows: spans.map((span) => ({ span, words, light: 1 })),
      one: [top, top + one] as const,
      melt,
    };
    const { surfaces, labels } = drawBlock(block, row, 5, "pilot");
    const sides = surfaces.map(({ outline }) => outline.map(([, y]) => y));
    const [upper, lower] = [Math.min(...sides.flat()), Math.max(...sides.flat())];
    const flat = cells("cell", row.columns, words, [5, 0], 1).map(({ at }) => at[1]);
    for (const [i, { at, strength }] of labels.entries()) {
      const middle = at[1] - (flat[i % 3] ?? 0);
      expect(strength === 0 || (middle > upper && middle < lower)).toBe(true);
      // The word of a row alone is always in its middle.
      expectClose(count === 1 ? middle + 100 : 1, count === 1 ? (upper + lower) / 2 + 100 : 1);
    }
  });
});
