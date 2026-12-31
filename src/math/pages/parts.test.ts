import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { edgesOf, type Place } from "../drawing";
import { placesOf, TALL, WIDE } from "./form";
import { addressText, arrived, cornersOfPage, linesTo, noteBeside, rowOf } from "./parts";

const forms = fc.constantFrom(WIDE, TALL);
const heights = (outline: readonly Place[]) => {
  const ys = outline.map(([, y]) => y);
  return { top: Math.min(...ys), bottom: Math.max(...ys) };
};

describe("the rows of a piece", () => {
  const rowsAt = (form: typeof WIDE, of: number, cut: number) =>
    Array.from({ length: of }, (_, at) =>
      rowOf(`${at}`, form, [0, placesOf(form).row(at)], 20, { at, of }, cut, "tone"),
    );

  test.prop([forms, fc.integer({ min: 2, max: 10 })])(
    "have no space before the cut",
    (form, of) => {
      const rows = rowsAt(form, of, 0).map(({ outline }) => heights(outline));
      for (const [i, { bottom }] of rows.slice(0, -1).entries()) {
        expect(bottom).toBeGreaterThan(rows[i + 1]?.top ?? 0);
      }
    },
  );

  test.prop([forms, fc.integer({ min: 2, max: 10 })])(
    "have the same space after it",
    (form, of) => {
      const rows = rowsAt(form, of, 1).map(({ outline }) => heights(outline));
      for (const [i, { top, bottom }] of rows.entries()) {
        expectClose(bottom - top, form.row - form.gap);
        if (i > 0) {
          expectClose(top - (rows[i - 1]?.bottom ?? 0), form.gap);
        }
      }
    },
  );

  test.prop([forms, fc.integer({ min: 1, max: 10 }), between(0, 1)])(
    "have one light on the whole piece, and the piece keeps its two ends",
    (form, of, cut) => {
      const rows = rowsAt(form, of, cut);
      const whole = heights(rows[0]?.whole ?? []);
      for (const row of rows) {
        const own = heights(row.whole ?? []);
        expectClose(own.top + 100, whole.top + 100);
        expectClose(own.bottom + 100, whole.bottom + 100);
      }
      expectClose(heights(rows[0]?.outline ?? []).top + 100, whole.top + 100);
      expectClose(heights(rows.at(-1)?.outline ?? []).bottom + 100, whole.bottom + 100);
    },
  );
});

describe("the frame at the end of a line", () => {
  test.prop([between(0, 0.8), between(0, 1), between(0, 1)])(
    "changes only when the line is near, and never back",
    (far, one, other) => {
      expect(arrived(far)).toBe(0);
      expect(arrived(1)).toBe(1);
      expect(arrived(Math.min(one, other))).toBeLessThanOrEqual(arrived(Math.max(one, other)));
    },
  );
});

describe("the click area of a page", () => {
  test.prop([forms, fc.constantFrom(-1 as const, 1 as const), fc.integer({ min: 0, max: 8 })])(
    "has the page and its row, and ends where the next page starts",
    (form, side, page) => {
      const places = placesOf(form);
      const corners = cornersOfPage(form, side, page);
      const { top, bottom } = heights(corners);
      const xs = corners.map(([x]) => side * x);
      expectClose(Math.min(...xs), places.tile.inner);
      expectClose(Math.max(...xs), form.half);
      expect(places.page.middle + form.page.width / 2).toBeLessThanOrEqual(form.half + 1e-9);
      expectClose((top + bottom) / 2 + 100, places.row(page) + 100);
      expectClose(bottom + 100, heights(cornersOfPage(form, side, page + 1)).top + 100);
    },
  );
});

describe("the line to a frame", () => {
  test.prop([between(0, 1)])("has a bright part that starts at the page", (way) => {
    const [quiet, bright] = linesTo(
      "line",
      [-30, 0],
      [-10, 20],
      { quiet: "a", tone: "b" },
      { strength: 1, way, light: 1 },
    );
    expect(quiet?.points).toEqual([
      [-30, 0],
      [-10, 20],
    ]);
    expect(bright?.points[0]).toEqual([-30, 0]);
    expectClose(bright?.points[1]?.[0] ?? 0, -30 + 20 * way);
    expect(bright?.strength).toBe(way > 0 ? 1 : 0);
  });
});

describe("the address with its note", () => {
  test.prop([forms, fc.constantFrom(-1, 1), fc.nat(2)])(
    "starts at the outer edge, and the note is beside it",
    (form, side, line) => {
      const digits = addressText<"a">("address", form, side as -1 | 1, line, "230", "a", 1);
      const note = noteBeside<"a">("note", form, side as -1 | 1, line, digits, "page 2", "a", 1);
      const [left, right] = edgesOf(digits);
      const [from, to] = edgesOf(note);
      expectClose(side < 0 ? left : right, side * form.half);
      expectClose(side < 0 ? from - right : left - to, form.address.space);
    },
  );
});
