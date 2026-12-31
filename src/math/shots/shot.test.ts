import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expectClose } from "../../test/approx";
import { between, real } from "../../test/arbitraries";
import type { Place } from "../drawing";
import { within } from "../motion";
import {
  inTurn,
  type LinkPart,
  mixShots,
  type PlatePart,
  type RowPart,
  type Shot,
  type WordPart,
} from "./shot";

const place: fc.Arbitrary<Place> = fc.tuple(real(80), real(45));
const part = fc.oneof(fc.constantFrom(0, 1), between(0, 1));
const row: fc.Arbitrary<RowPart> = fc.record({
  start: place,
  light: part,
  strength: between(0.1, 1),
  up: part,
  down: part,
  words: part,
  more: part,
});
const KEYS = ["a", "b", "c"];
const partsOf = <Item>(own: fc.Arbitrary<Item>) =>
  fc.dictionary(fc.constantFrom(...KEYS), own, { noNullPrototype: true });
const link: fc.Arbitrary<LinkPart> = fc.record({
  left: fc.constant("a"),
  right: fc.constant("b"),
  way: part,
  light: part,
  strength: between(0.1, 1),
});
const word: fc.Arbitrary<WordPart> = fc.record({
  at: place,
  parts: fc.constant([{ text: "id", tone: "text" as const }]),
  style: fc.constant("name" as const),
  size: between(2, 8),
  anchor: fc.constant("start" as const),
  strength: between(0.1, 1),
});
const plate: fc.Arbitrary<PlatePart> = fc.record({
  from: place,
  to: place,
  radius: between(1, 3),
  tone: fc.constant("memory" as const),
  light: part,
  strength: between(0.1, 1),
});
const shot: fc.Arbitrary<Shot> = fc.record({
  rows: partsOf(row),
  links: partsOf(link),
  plates: partsOf(plate),
  words: partsOf(word),
});
const KINDS = ["rows", "links", "plates", "words"] as const;
const EMPTY: Shot = { rows: {}, links: {}, plates: {}, words: {} };
const inside = between(0.001, 0.999);

describe("the way from one shot to the next one", () => {
  test.prop([shot, shot])("starts at the first shot and ends at the second one", (a, b) => {
    const [start, end] = [mixShots(a, b, 0), mixShots(a, b, 1)];
    for (const kind of KINDS) {
      expect(start[kind], kind).toEqual({
        ...Object.fromEntries(
          Object.entries(b[kind]).map(([key, own]) => [key, { ...own, strength: 0 }]),
        ),
        ...a[kind],
      });
      expect(end[kind], kind).toEqual(b[kind]);
    }
  });

  test.prop([shot, shot, inside, between(0, 0.8), between(0.05, 0.2)])(
    "moves each part with a turn only in its turn, and the other parts all the time",
    (a, b, k, from, length) => {
      const turns = Object.fromEntries(KEYS.map((key) => [key, [from, from + length] as const]));
      const now = mixShots(a, { ...b, turns }, k);
      const own = within(k, from, from + length);
      const same = mixShots(a, b, own);
      for (const kind of KINDS) {
        expect(now[kind], kind).toEqual(same[kind]);
      }
    },
  );

  test.prop([link, link, inside, inside])(
    "never lets a line run back",
    (before, after, k, more) => {
      const at = (part: number): LinkPart | undefined =>
        mixShots({ ...EMPTY, links: { a: before } }, { ...EMPTY, links: { a: after } }, part).links
          .a;
      const [early, late] = [at(Math.min(k, more)), at(Math.max(k, more))];
      expect(late?.way).toBeGreaterThanOrEqual(early?.way ?? Number.NaN);
      if (after.way < before.way) {
        // It keeps its length and becomes weak.
        expect(early?.way).toBe(before.way);
        expect(late?.strength).toBeLessThanOrEqual(early?.strength ?? Number.NaN);
      }
    },
  );

  test.prop([shot, shot, inside])(
    "lets a row that jumps stay if its place is the same",
    (a, b, k) => {
      const same = {
        ...b,
        rows: Object.fromEntries(
          Object.entries(b.rows).map(([key, own]) => [
            key,
            { ...own, start: a.rows[key]?.start ?? own.start },
          ]),
        ),
      };
      const jumps = (): boolean => true;
      expect(mixShots(a, { ...same, jumps }, k).rows).toEqual(mixShots(a, same, k).rows);
    },
  );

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

  test.prop([row, row, inside])("lets a copy start as the other row", (old, next, k) => {
    const [a, b] = [
      { ...EMPTY, rows: { a: old } },
      { ...EMPTY, rows: { a: old, b: next }, copies: { b: "a" } },
    ];
    expect(mixShots(a, b, k).rows.a).toEqual(old);
    // As if the row had been there two times.
    expect(mixShots(a, b, k).rows.b).toEqual(
      mixShots({ ...a, rows: { a: old, b: old } }, b, k).rows.b,
    );
    expect(mixShots(b, b, 0).rows).toEqual(b.rows);
    expect(mixShots(b, b, k).rows.b).toEqual(next);
  });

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
      expect(mixShots(a, { ...b, turns, below: () => true }, k).over.size).toBe(0);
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
