import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expectClose } from "../../test/approx";
import { between, real } from "../../test/arbitraries";
import type { Place } from "../drawing";
import { inTurn, mixShots, type RowPart, type Shot } from "./shot";

const place: fc.Arbitrary<Place> = fc.tuple(real(80), real(45));
const part = fc.oneof(fc.constantFrom(0, 1), between(0, 1));
const row: fc.Arbitrary<RowPart> = fc.record({
  start: place,
  light: part,
  strength: between(0.1, 1),
  up: part,
  down: part,
  words: part,
});
const KEYS = ["a", "b", "c"];
const rows = fc.dictionary(fc.constantFrom(...KEYS), row);
const shot: fc.Arbitrary<Shot> = rows.map((own) => ({
  rows: own,
  links: {},
  plates: {},
  words: {},
}));
const inside = between(0.001, 0.999);

describe("the way from one shot to the next one", () => {
  test.prop([shot, shot])("starts at the first shot and ends at the second one", (a, b) => {
    expect(mixShots(a, b, 0).rows).toEqual({
      ...Object.fromEntries(
        Object.entries(b.rows).map(([key, own]) => [key, { ...own, strength: 0 }]),
      ),
      ...a.rows,
    });
    expect(mixShots(a, b, 1).rows).toEqual(b.rows);
  });

  test.prop([shot, shot, inside])(
    "lets a part that goes or comes stay at its place, and never shows it too strong",
    (a, b, k) => {
      const { rows: now } = mixShots(a, b, k);
      for (const [key, own] of Object.entries(now)) {
        const [old, next] = [a.rows[key], b.rows[key]];
        const strongest = Math.max(old?.strength ?? 0, next?.strength ?? 0);
        expect(own.strength).toBeGreaterThanOrEqual(0);
        expect(own.strength).toBeLessThanOrEqual(strongest + 1e-12);
        if (old === undefined || next === undefined) {
          expect(own.start).toEqual((old ?? next)?.start);
        }
      }
    },
  );

  test.prop([shot, shot, inside])("keeps the order in which the parts are drawn", (a, b, k) => {
    // A later part lies over an earlier one. If a part goes, it must not fall below the others.
    const old = Object.keys(a.rows);
    for (const jumps of [() => false, () => true]) {
      const now = Object.keys(mixShots(a, { ...b, jumps }, k).rows);
      expect(now.filter((key) => old.includes(key))).toEqual(
        old.filter((key) => now.includes(key)),
      );
    }
  });

  test.prop([shot, shot, inside])(
    "never shows the words of two rows that change places",
    (a, b, k) => {
      const blank = (own: Shot): Shot => ({
        ...own,
        rows: Object.fromEntries(
          Object.entries(own.rows).map(([key, one]) => [key, { ...one, words: 0 }]),
        ),
      });
      const goes = Object.values(mixShots(a, blank(a), k).rows).map(({ words }) => words);
      const comes = Object.values(mixShots(blank(b), b, k).rows).map(({ words }) => words);
      expect(Math.min(Math.max(0, ...goes), Math.max(0, ...comes))).toBe(0);
      for (const [i, { words }] of Object.values(a.rows).entries()) {
        expect(goes[i]).toBeLessThanOrEqual(words);
      }
    },
  );

  test.prop([shot, shot, inside])("never moves a row that jumps", (a, b, k) => {
    const turns = Object.fromEntries(KEYS.map((key) => [key, [0, 1] as const]));
    const { rows: now } = mixShots(a, { ...b, turns, jumps: () => true }, k);
    for (const [key, own] of Object.entries(now)) {
      expect([a.rows[key]?.start, b.rows[key]?.start]).toContainEqual(own.start);
    }
  });

  test.prop([shot, shot, inside, between(0, 0.8), between(0.05, 0.2)])(
    "moves a row with a turn only in its turn, and over the other rows",
    (a, b, k, from, length) => {
      const to = from + length;
      const turns = { a: [from, to] as const };
      const { rows: now, over } = mixShots(a, { ...b, turns }, k);
      const [old, next] = [a.rows.a, b.rows.a];
      fc.pre(old !== undefined && next !== undefined);
      if (k <= from) {
        expect(now.a).toEqual(old);
      } else if (k >= to) {
        expect(now.a).toEqual(next);
      }
      const moves =
        k > from &&
        k < to &&
        Math.hypot(old.start[0] - next.start[0], old.start[1] - next.start[1]) > 0;
      expect(over.has("a")).toBe(moves);
      expect(mixShots(a, { ...b, turns, below: true }, k).over.size).toBe(0);
    },
  );
});

describe("turns", () => {
  const count = fc.integer({ min: 1, max: 9 });
  test.prop([count, between(0, 0.4), between(0.5, 1), between(1, 3)])(
    "fill their part of the motion, one after the other",
    (n, from, to, overlap) => {
      const keys = Array.from({ length: n }, (_, i) => `row ${i}`);
      const turns = Object.values(inTurn(keys, [from, to], overlap));
      expect(turns).toHaveLength(n);
      expectClose(turns[0]?.[0] ?? -1, from);
      expectClose(turns.at(-1)?.[1] ?? -1, to);
      turns.slice(1).forEach(([start, end], i) => {
        const [before = 0, done = 0] = turns[i] ?? [];
        expect(start).toBeGreaterThan(before);
        expectClose(end - start, done - before, 1e-6);
        // The next one starts when the one before has done 1 / overlap of its way.
        expectClose((start - before) * overlap, done - before, 1e-6);
      });
    },
  );
});
