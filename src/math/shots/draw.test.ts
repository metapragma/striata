import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expectCloseVector } from "../../test/approx";
import { between, real } from "../../test/arbitraries";
import { boxOf } from "../../test/picture";
import { type Place, wordsOf } from "../drawing";
import type { Column, Row } from "../table";
import { drawMoment, type Look, type RowOf } from "./draw";
import type { LinkPart, Moment, RowPart } from "./shot";

const column = (name: string, x: number): Column<string> => ({
  name,
  x,
  anchor: "start",
  style: "value",
  size: 4,
  down: 1,
  headUp: 0,
});
const form = (width: number, columns: readonly Column<string>[]): Row<string> => ({
  width,
  height: 5,
  radius: 2.5,
  columns,
});
const look: Look = {
  left: form(24, [column("name", 2), column("id", 16)]),
  right: form(34, [column("id", 2), column("code", 12), column("day", 24)]),
  slit: 0.4,
  line: [0.4, 0.2],
  dot: [0.7, 0.5],
};
const ROWS: Readonly<Record<string, RowOf>> = {
  ada: { side: "left", words: { name: "Ada", id: 10 } },
  first: { side: "right", words: { id: 10, code: "OS1", day: "Mon" } },
  second: { side: "right", words: { id: 10, code: "2 flights" } },
};
const rowOf = (key: string): RowOf => ROWS[key] ?? { side: "left", words: {} };

const part = (start: Place, more: Partial<RowPart> = {}): RowPart => ({
  start,
  light: 1,
  strength: 1,
  up: 0,
  down: 0,
  words: 1,
  more: 1,
  ...more,
});
const moment = (more: Partial<Moment>): Moment => ({
  rows: {},
  links: {},
  plates: {},
  words: {},
  over: new Set(),
  ...more,
});
const place: fc.Arbitrary<Place> = fc.tuple(real(60), real(45));

describe("a line between two rows", () => {
  const start = between(-80, -40).chain((x) => real(45).map((y): Place => [x, y]));
  const end = between(0, 40).chain((x) => real(45).map((y): Place => [x, y]));
  test.prop([start, end, between(0.01, 1), between(0, 1)])(
    "goes from the right end of the left row to the left end of the right row",
    (from, to, way, light) => {
      const link = { left: "ada", right: "first", light, strength: 1 };
      const rows = { ada: part(from), first: part(to) };
      const all = drawMoment(look, moment({ rows, links: { l: { ...link, way: 1 } } }), rowOf);
      const [line] = all.lines;
      expectCloseVector(line?.points[0] ?? [], [from[0] + look.left.width, from[1]]);
      expectCloseVector(line?.points.at(-1) ?? [], to);
      // A line that is on its way starts at the right row and does not go beyond the left one.
      const some = drawMoment(look, moment({ rows, links: { l: { ...link, way } } }), rowOf);
      const head = some.lines[0]?.points[0]?.[0] ?? Number.NaN;
      expectCloseVector([head], [to[0] + (from[0] + look.left.width - to[0]) * way]);
      expect(some.dots).toHaveLength(2);
    },
  );

  test.prop([start, end])("is not there before it starts, and not without its two rows", (a, b) => {
    const link = { left: "ada", right: "first", way: 1, light: 1, strength: 1 };
    const count = (more: Partial<Moment>) => {
      const { lines, dots } = drawMoment(look, moment(more), rowOf);
      return lines.length + dots.length;
    };
    const rows = { ada: part(a), first: part(b) };
    expect(count({ rows, links: { l: { ...link, way: 0 } } })).toBe(0);
    expect(count({ rows: { ada: part(a) }, links: { l: link } })).toBe(0);
    expect(count({ rows, links: { l: link } })).toBe(3);
  });
});

describe("some lines", () => {
  const rows = { ada: part([-60, 0]), first: part([10, -8]), second: part([10, 8]) };
  const to = (right: string, more: Partial<LinkPart> = {}): LinkPart => ({
    left: "ada",
    right,
    way: 1,
    light: 1,
    strength: 1,
    ...more,
  });

  test.prop([between(0.1, 1), between(0.1, 1), between(0.1, 1)])(
    "go away with their rows",
    (pilot, flight, own) => {
      const weak = {
        ada: part([-60, 0], { strength: pilot }),
        first: part([10, 0], { strength: flight }),
      };
      const links = { l: to("first", { strength: own }) };
      const { lines, dots } = drawMoment(look, moment({ rows: weak, links }), rowOf);
      for (const { strength } of [...lines, ...dots]) {
        expectCloseVector([strength ?? 1], [own * Math.min(pilot, flight)]);
      }
    },
  );

  test.prop([between(0, 0.49), between(0.5, 1), fc.boolean()])(
    "lie on each other with the bright one at the top",
    (quiet, bright, first) => {
      const links = first
        ? { one: to("first", { light: bright }), two: to("second", { light: quiet }) }
        : { two: to("second", { light: quiet }), one: to("first", { light: bright }) };
      const { lines } = drawMoment(look, moment({ rows, links }), rowOf);
      expect(lines.map(({ key }) => key)).toEqual(["two", "one"]);
    },
  );

  test.prop([between(0.001, 0.02)])("start with dots that are still weak", (way) => {
    const links = { l: to("first", { way }) };
    for (const { strength } of drawMoment(look, moment({ rows, links }), rowOf).dots) {
      expect(strength).toBeLessThan(0.2);
    }
  });
});

describe("a row", () => {
  test.prop([place, between(0, 1)])(
    "has the size of its table, and grows only where it melts",
    (at, melt) => {
      const outline = (more: Partial<RowPart>) =>
        boxOf(drawMoment(look, moment({ rows: { ada: part(at, more) } }), rowOf), "ada");
      const own = outline({});
      expectCloseVector(
        [own.left, own.right, own.top, own.bottom],
        [
          at[0],
          at[0] + look.left.width,
          at[1] - look.left.height / 2,
          at[1] + look.left.height / 2,
        ],
      );
      const [up, down] = [outline({ up: melt }), outline({ down: melt })];
      expectCloseVector([up.left, up.right, up.bottom], [own.left, own.right, own.bottom]);
      expectCloseVector([down.left, down.right, down.top], [own.left, own.right, own.top]);
      expect(up.top).toBeLessThanOrEqual(own.top);
      expect(down.bottom).toBeGreaterThanOrEqual(own.bottom);
    },
  );

  test.prop([place])(
    "touches the next row when both have melted, without round corners between them",
    (at) => {
      const next: Place = [at[0], at[1] + look.left.height + look.slit];
      const rows = { first: part(at, { down: 1 }), second: part(next, { up: 1 }) };
      const drawing = drawMoment(look, moment({ rows }), rowOf);
      const [a, b] = [boxOf(drawing, "first"), boxOf(drawing, "second")];
      // The first row is one of the right table, so its round corners are at its right.
      expect(drawing.surfaces[0]?.outline).toContainEqual([a.right, a.bottom]);
      expect(a.bottom).toBeGreaterThan(b.top);
    },
  );

  test.prop([place, place])(
    "goes over the other rows with its words, and has a dark edge there",
    (a, b) => {
      const rows = { ada: part(a), first: part(b), second: part(b) };
      const drawing = drawMoment(look, moment({ rows, over: new Set(["first"]) }), rowOf);
      expect(drawing.surfaces.map(({ key }) => key)).toEqual(["ada", "second"]);
      expect(drawing.moving?.surfaces.map(({ key, tone }) => [key, tone])).toEqual([
        ["rim first", "ground"],
        ["first", "right"],
      ]);
      expect(drawing.moving?.labels.map(wordsOf)).toEqual(["10", "OS1", "Mon"]);
      // Its line goes with it, so that the dot at its end stays whole.
      const link = { left: "ada", right: "first", way: 1, light: 1, strength: 1 };
      const links = { up: link, still: { ...link, right: "second" } };
      const lined = drawMoment(look, moment({ rows, links, over: new Set(["first"]) }), rowOf);
      expect(lined.lines.map(({ key }) => key)).toEqual(["still"]);
      expect(lined.dots).toHaveLength(2);
      expect(lined.moving?.lines.map(({ key }) => key)).toEqual(["up"]);
      expect(lined.moving?.dots).toHaveLength(2);
      // A total has no word for the day.
      expect(drawing.labels.map(wordsOf)).toEqual(["Ada", "10", "10", "2 flights"]);
    },
  );
});
