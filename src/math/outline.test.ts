import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expectClose } from "../test/approx";
import { between, real } from "../test/arbitraries";
import { areaOf } from "../test/area";
import type { Place } from "./drawing";
import { unit } from "./motion";
import {
  arrowAlong,
  besideBox,
  cutOut,
  lineAlong,
  type Radii,
  roundedBox,
  startOfWay,
  strip,
} from "./outline";

const place: fc.Arbitrary<Place> = fc.tuple(real(80), real(45));
const size = fc.tuple(between(1, 80), between(1, 40));
const radius = fc.oneof(fc.constant(0), between(0, 60));
const radii: fc.Arbitrary<Radii> = fc.tuple(radius, radius, radius, radius);

const xs = (outline: readonly Place[]): number[] => outline.map(([x]) => x);
const ys = (outline: readonly Place[]): number[] => outline.map(([, y]) => y);

/** The distance from a place to the nearest place of an outline, on its corners or between them. */
function distance([x, y]: Place, outline: readonly Place[]): number {
  return Math.min(
    ...outline.map(([ax, ay], i) => {
      const [bx, by] = outline[(i + 1) % outline.length] ?? [ax, ay];
      const [dx, dy] = [bx - ax, by - ay];
      const k = unit(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
      return Math.hypot(ax + k * dx - x, ay + k * dy - y);
    }),
  );
}

/** A little more than the largest distance of a round corner from a true circle. */
const NEAR = 0.0021;

describe("the first part of a way", () => {
  const long = (way: readonly Place[]): number =>
    way
      .slice(1)
      .reduce(
        (sum, [x, y], i) => sum + Math.hypot(x - (way[i]?.[0] ?? x), y - (way[i]?.[1] ?? y)),
        0,
      );

  test.prop([fc.array(place, { minLength: 1, maxLength: 6 }), between(0, 1)])(
    "has its part of the length, and the same corners",
    (way, part) => {
      const shown = startOfWay(way, part);
      expectClose(long(shown) + 1000, part * long(way) + 1000);
      expect(shown[0]).toEqual(way[0]);
      // All places before the last one are corners of the way, in order.
      const same = ([x, y]: Place, [a, b]: Place) => x === a && y === b;
      const corners = way.filter((at, i) => i === 0 || !same(at, way[i - 1] ?? at));
      for (const [i, [x, y]] of shown.slice(0, -1).entries()) {
        expectClose(x + 1000, (corners[i]?.[0] ?? Number.NaN) + 1000);
        expectClose(y + 1000, (corners[i]?.[1] ?? Number.NaN) + 1000);
      }
      const whole = startOfWay(way, 1).at(-1) ?? [Number.NaN, Number.NaN];
      const [x, y] = way.at(-1) ?? [0, 0];
      expectClose(whole[0] + 1000, x + 1000);
      expectClose(whole[1] + 1000, y + 1000);
    },
  );
});

describe("a box with round corners", () => {
  test.prop([place, size, radii])("fills its place from side to side", (at, [w, h], corners) => {
    const outline = roundedBox(at, [w, h], corners);
    expectClose(Math.min(...xs(outline)) + 1000, at[0] - w / 2 + 1000);
    expectClose(Math.max(...xs(outline)) + 1000, at[0] + w / 2 + 1000);
    expectClose(Math.min(...ys(outline)) + 1000, at[1] - h / 2 + 1000);
    expectClose(Math.max(...ys(outline)) + 1000, at[1] + h / 2 + 1000);
  });

  test.prop([place, size, radii])("has the given radius at each corner", (at, [w, h], corners) => {
    const most = Math.min(w, h) / 2;
    const fitting = corners.map((r) => (r * most) / 60) as unknown as Radii;
    const outline = roundedBox(at, [w, h], fitting);
    const signs = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const;
    signs.forEach(([sx, sy], i) => {
      const corner: Place = [at[0] + (sx * w) / 2, at[1] + (sy * h) / 2];
      // The middle of a round corner is this far from the corner of the box.
      const away = (Math.SQRT2 - 1) * (fitting[i] ?? 0);
      expect(Math.abs(distance(corner, outline) - away)).toBeLessThan(NEAR);
    });
  });

  test.prop([place, between(0.3, 20)])("is a circle if its corners are half as large", (at, r) => {
    const outline = roundedBox(at, [2 * r, 2 * r], [r, r, r, r]);
    outline.forEach((here, i) => {
      const next = outline[(i + 1) % outline.length] ?? here;
      const middle = [(here[0] + next[0]) / 2 - at[0], (here[1] + next[1]) / 2 - at[1]] as const;
      expectClose(Math.hypot(here[0] - at[0], here[1] - at[1]), r, 1e-6);
      // No straight part is so far inside that the eye sees it, for a small corner and for a large one.
      expect(r - Math.hypot(...middle)).toBeLessThan(NEAR);
    });
  });

  test.prop([place, size, radii])(
    "makes corners that do not fit smaller, all in the same way",
    (at, [w, h], corners) => {
      const outline = roundedBox(at, [w, h], corners);
      const [a, b, c, d] = corners;
      const share = Math.min(1, w / (a + b), h / (b + c), w / (c + d), h / (d + a));
      // A round corner takes this part of the square of its radius from the box.
      const lost = 1 - Math.PI / 4;
      const squares = corners.reduce((sum, r) => sum + (r * (share || 0)) ** 2, 0);
      const missing = w * h - lost * squares - areaOf(outline);
      // The straight parts of a corner are inside of the circle, and very near to it.
      const round = corners.reduce((sum, r) => sum + r * (share || 0) * (Math.PI / 2), 0);
      expect(missing).toBeGreaterThan(-1e-6);
      expect(missing).toBeLessThan(NEAR * round + 1e-6);
    },
  );
});

describe("a strip along a way", () => {
  /** A way that goes up or down one time, or is flat. */
  const way = fc.tuple(real(45), real(30), between(5, 40)).map(
    ([start, rise, length]) =>
      (x: number) =>
        start + rise * Math.tanh(x / length),
  );
  const range = fc
    .tuple(real(60), between(2, 60))
    .map(([start, length]): [number, number] => [start, start + length]);

  test.prop([way, range, between(0.5, 8), radius])(
    "has its middle on the way, and its given height behind the round start",
    (y, [start, end], half, round) => {
      const outline = strip(y, [start, end], half, round);
      const r = Math.min(round, half, end - start);
      for (let i = 0; i < outline.length / 2; i += 1) {
        const [x, top] = outline[i] ?? [0, 0];
        const [below, bottom] = outline[outline.length - 1 - i] ?? [0, 0];
        expect(below).toBe(x);
        expectClose((top + bottom) / 2 + 1000, y(x) + 1000);
        expect(bottom - top).toBeLessThanOrEqual(2 * half + 1e-9);
        if (x >= start + r) {
          expectClose(bottom - top, 2 * half);
        }
      }
      expectClose(Math.min(...xs(outline)) + 1000, start + 1000);
      expectClose(Math.max(...xs(outline)) + 1000, end + 1000);
    },
  );

  test.prop([way, range])("has a line in its middle", (y, [start, end]) => {
    const line = lineAlong(y, [start, end]);
    expect(line[0]?.[0]).toBe(start);
    expectClose((line.at(-1)?.[0] ?? 0) + 1000, end + 1000);
    line.forEach(([x, height], i) => {
      expect(height).toBe(y(x));
      expect(x).toBeGreaterThan(line[i - 1]?.[0] ?? Number.NEGATIVE_INFINITY);
    });
  });

  test.prop([real(45), range, between(0.5, 8), radius])(
    "is a box with a round start on a flat way",
    (y, [start, end], half, round) => {
      const outline = strip(() => y, [start, end], half, round);
      const r = Math.min(round, half, end - start);
      const middle: Place = [(start + end) / 2, y];
      const box = roundedBox(middle, [end - start, 2 * half], [r, 0, 0, r]);
      expectClose(areaOf(outline), areaOf(box), 1e-6);
      for (const corner of box) {
        expect(distance(corner, outline)).toBeLessThan(1e-6);
      }
    },
  );
});

describe("a cut", () => {
  const box = fc.tuple(place, size, radii).map(([at, wh, corners]) => roundedBox(at, wh, corners));

  test.prop([box, real(140), between(0, 100)])(
    "keeps the part between its two lines, and nothing else",
    (outline, left, width) => {
      const right = left + width;
      const parts = [
        cutOut(outline, Number.NEGATIVE_INFINITY, left),
        cutOut(outline, left, right),
        cutOut(outline, right, Number.POSITIVE_INFINITY),
      ];
      for (const x of xs(parts[1] ?? [])) {
        expect(x).toBeGreaterThanOrEqual(left - 1e-9);
        expect(x).toBeLessThanOrEqual(right + 1e-9);
      }
      // The three parts are the whole surface.
      const total = parts.reduce((sum, part) => sum + areaOf(part), 0);
      expectClose(total, areaOf(outline), 1e-6);
    },
  );

  test.prop([box])("far away from a surface changes nothing", (outline) => {
    expect(cutOut(outline, -1000, 1000)).toEqual(outline);
    expect(cutOut(outline, 1000, 2000)).toEqual([]);
  });
});

describe("a line behind a box", () => {
  const line = fc.array(place, { minLength: 2, maxLength: 8 });
  /** Places on each straight piece of a line. */
  const onLine = (points: readonly Place[]): readonly Place[] =>
    points.slice(1).flatMap((b, i) => {
      const a = points[i] ?? b;
      return [0.03, 0.21, 0.5, 0.68, 0.97].map(
        (k): Place => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k],
      );
    });
  /** The distance from a place to the nearest place of a line. */
  const toLine = ([x, y]: Place, points: readonly Place[]): number =>
    Math.min(
      ...points.slice(1).map((b, i) => {
        const a = points[i] ?? b;
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const all = dx * dx + dy * dy;
        const k = all === 0 ? 0 : unit(((x - a[0]) * dx + (y - a[1]) * dy) / all);
        return Math.hypot(x - a[0] - k * dx, y - a[1] - k * dy);
      }),
    );

  test.prop([line, place, size])("shows only beside the box, and all of it", (points, at, wh) => {
    const to: Place = [at[0] + wh[0], at[1] + wh[1]];
    const parts = besideBox(points, [at, to]);
    const isIn = ([x, y]: Place, space: number): boolean =>
      x > at[0] + space && x < to[0] - space && y > at[1] + space && y < to[1] - space;
    for (const part of parts) {
      for (const shown of onLine(part)) {
        expect(isIn(shown, 1e-6)).toBe(false);
        expect(toLine(shown, points)).toBeLessThan(1e-6);
      }
    }
    for (const shown of onLine(points).filter((one) => !isIn(one, -1e-6))) {
      expect(Math.min(...parts.map((part) => toLine(shown, part)))).toBeLessThan(1e-6);
    }
  });

  test.prop([line])("stays as it is if the box is far away", (points) => {
    expect(
      besideBox(points, [
        [500, 500],
        [600, 600],
      ]),
    ).toEqual([points]);
  });
});

describe("an arrow along a way", () => {
  const form = { width: 1, head: [3, 4] } as const;
  const way = fc.array(place, { minLength: 2, maxLength: 6 });
  const longOf = (places: readonly Place[]): number =>
    places.slice(1).reduce((sum, [x, y], i) => {
      const [px, py] = places[i] ?? [x, y];
      return sum + Math.hypot(x - px, y - py);
    }, 0);

  test.prop([way])("has its tip at the end of the way, in the middle of its outline", (places) => {
    fc.pre(longOf(places) > 1e-6);
    const outline = arrowAlong(places, form);
    expect(outline.length % 2).toBe(1);
    expect(outline[(outline.length - 1) / 2]).toEqual(places.at(-1));
  });

  test.prop([place, place])(
    "has the length of a straight way and the area of its parts",
    (a, b) => {
      const long = longOf([a, b]);
      fc.pre(long > 1e-3);
      const share = Math.min(1, (0.8 * long) / 3);
      const area = (long - share * 3) * share * 1 + (share * 3 * share * 4) / 2;
      expectClose(areaOf(arrowAlong([a, b], form)), area, 1e-6);
    },
  );

  test.prop([way])("stays near its way", (places) => {
    fc.pre(longOf(places) > 1e-6);
    // The way is an open line, and the distance is to a closed one, so the way goes back too.
    const back = [...places, ...places.slice(1, -1).reverse()];
    for (const corner of arrowAlong(places, form)) {
      expect(distance(corner, back)).toBeLessThan(2 + 1e-6);
    }
  });

  test.prop([place])("is not there on a way without a length", (at) => {
    expect(arrowAlong([at, at], form)).toEqual([]);
    expect(arrowAlong([at], form)).toEqual([]);
  });
});
