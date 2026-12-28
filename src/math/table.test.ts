import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expectClose } from "../test/approx";
import { between, real } from "../test/arbitraries";
import { inkOn, LABEL_STYLES, type LabelStyle, type Place, typeset } from "./drawing";
import { type Radii, roundedBox } from "./outline";
import { type Column, cells, columnOf, cornersOf, heads, rowOutline } from "./table";

const place: fc.Arbitrary<Place> = fc.tuple(real(80), real(45));
const names = ["name", "hours", "id"] as const;
type Name = (typeof names)[number];

const look = fc.record({
  x: between(0, 60),
  anchor: fc.constantFrom("start" as const, "end" as const),
  style: fc.constantFrom(...(Object.keys(LABEL_STYLES) as LabelStyle[])),
  size: between(1, 12),
  down: real(5),
  headUp: between(0, 6),
});
const columns: fc.Arbitrary<readonly Column<Name>[]> = fc
  .tuple(look, look, look)
  .map((looks) => looks.map((own, i) => ({ ...own, name: names[i] ?? "id" })));
const row = { name: "Ada", hours: 5200, id: 10 };

describe("the form of a row", () => {
  const form = fc.record({ width: between(20, 80), height: between(5, 9), radius: between(1, 2) });
  const part = fc.oneof(fc.constantFrom(0, 1), between(0, 1));

  test.prop([place, form, part, part])(
    "starts at its left end, and has its round corners only at a free side",
    ([x, y], own, upper, lower) => {
      const box = (radii: Radii): readonly Place[] =>
        roundedBox([x + own.width / 2, y], [own.width, own.height], radii);
      const [up, low] = [upper * own.radius, lower * own.radius];
      const row = (straight?: "left" | "right") =>
        rowOutline([x, y], own, straight, [upper, lower]);
      expect(row()).toEqual(box([up, up, low, low]));
      expect(row("right")).toEqual(box([up, 0, 0, low]));
      expect(row("left")).toEqual(box([0, up, low, 0]));
    },
  );

  test.prop([fc.integer({ min: 2, max: 8 }), between(0.01, 1)])(
    "loses the round corners inside of a table that closes",
    (count, close) => {
      const all = Array.from({ length: count }, (_, i) => cornersOf(i, count, close));
      // The outer corners of the table stay as they are.
      expect([all[0]?.[0], all.at(-1)?.[1]]).toEqual([1, 1]);
      for (const inner of all.flat().slice(1, -1)) {
        expectClose(inner + 1, 2 - close);
      }
      expect(cornersOf(0, 1, close)).toEqual([1, 1]);
    },
  );
});

describe("a table", () => {
  test.prop([columns, place, between(0, 1)])(
    "has the value of each column at the place of the column",
    (all, at, light) => {
      const labels = cells("a", all, row, at, light);
      expect(labels.map(({ parts }) => parts.map(({ text }) => text))).toEqual([
        ["Ada"],
        ["5200"],
        ["10"],
      ]);
      labels.forEach((text, i) => {
        const column = all[i];
        if (column === undefined) {
          throw new Error("There are more texts than columns.");
        }
        const { x, down, style, anchor, size } = column;
        const own = typeset(
          `a-${column.name}`,
          [at[0] + x, at[1] + down],
          `${row[column.name]}`,
          inkOn(light),
          style,
          {
            anchor,
            size,
          },
        );
        expect({ ...text, strength: 1 }).toEqual(own);
      });
    },
  );

  test.prop([columns, place])("shows the words of a quiet row a little weaker", (all, at) => {
    const [quiet, bright] = [0, 1].map((light) => cells("a", all, row, at, light));
    all.forEach(({ style }, i) => {
      const [weak = 0, full = 0] = [quiet?.[i]?.strength, bright?.[i]?.strength];
      expect(weak).toBeGreaterThan(0.8);
      expect(weak).toBeLessThan(full);
      // Small data is weaker than the words in the same row.
      expect(full < 1).toBe(style === "data");
    });
  });

  test.prop([columns])("finds a column by its name", (all) => {
    const form = { width: 1, height: 1, radius: 0, columns: all };
    expect(names.map((name) => columnOf(form, name))).toEqual(all);
    expect(() => columnOf({ ...form, columns: all.slice(1) }, "name")).toThrow(/"name"/);
  });

  test.prop([columns, place, between(1, 5), between(0.1, 1)])(
    "has the name of each column above the column",
    (all, corner, size, strength) => {
      const labels = heads("a", all, corner, "muted", { size, strength });
      expect(labels).toEqual(
        all.map(({ name, x, headUp, anchor }) =>
          typeset(`a-${name}`, [corner[0] + x, corner[1] - headUp], name, "muted", "data", {
            anchor,
            size,
            strength,
          }),
        ),
      );
    },
  );
});
