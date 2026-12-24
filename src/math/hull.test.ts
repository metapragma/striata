import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose } from "../test/approx";
import { between, real } from "../test/arbitraries";
import { hull, inConvex, type Point, signedArea, together } from "./hull";

// Points on a grid of whole numbers. The products below are then exact, and
// equal points and points on one line occur often.
const gridPoint: fc.Arbitrary<Point> = fc.tuple(
  fc.integer({ min: -12, max: 12 }),
  fc.integer({ min: -12, max: 12 }),
);
const gridPoints = fc.array(gridPoint, { minLength: 0, maxLength: 14 });
/** Points that are not all on one line. */
const spread = gridPoints.filter((points) => hull(points).length >= 3);

const anyPoint: fc.Arbitrary<Point> = fc.tuple(real(100), real(100));

/** Positive: the turn from o→a to o→b is counterclockwise. 0: the three points are on one line. */
function turn(o: Point, a: Point, b: Point): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function same(a: Point, b: Point): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

/** True if p is on the straight line from a to b, the two ends included. */
function onSegment(a: Point, b: Point, p: Point): boolean {
  return (
    turn(a, b, p) === 0 &&
    Math.min(a[0], b[0]) <= p[0] &&
    p[0] <= Math.max(a[0], b[0]) &&
    Math.min(a[1], b[1]) <= p[1] &&
    p[1] <= Math.max(a[1], b[1])
  );
}

/** How many times a closed line goes around a point, counterclockwise. The point is not on the line. */
function winding(line: readonly Point[], [x, y]: Point): number {
  let count = 0;
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length] ?? a;
    if (a[1] <= y && b[1] > y && turn(a, b, [x, y]) > 0) {
      count += 1;
    }
    if (a[1] > y && b[1] <= y && turn(a, b, [x, y]) < 0) {
      count -= 1;
    }
  });
  return count;
}

/**
 * A place that is on no line between two grid points: the two fractions have
 * different prime denominators that are larger than each distance on the grid.
 */
const offGrid: fc.Arbitrary<Point> = gridPoint.map(([x, y]) => [x + 1 / 97, y + 1 / 89]);

describe("hull", () => {
  test.prop([gridPoints])("each corner is one of the points", (points) => {
    for (const corner of hull(points)) {
      expect(points.some((point) => same(point, corner))).toBe(true);
    }
  });

  test.prop([spread])("no point is outside the outline", (points) => {
    const corners = hull(points);
    for (const point of points) {
      corners.forEach((a, i) => {
        const b = corners[(i + 1) % corners.length] ?? a;
        expect(turn(a, b, point)).toBeGreaterThanOrEqual(0);
      });
    }
  });

  test.prop([spread])("each corner is a turn to the left, so no corner is on an edge", (points) => {
    const corners = hull(points);
    corners.forEach((corner, i) => {
      const before = corners[(i + corners.length - 1) % corners.length] ?? corner;
      const after = corners[(i + 1) % corners.length] ?? corner;
      expect(turn(before, corner, after)).toBeGreaterThan(0);
    });
  });

  test.prop([gridPoints])(
    "points on one line give the two ends, and all points are between them",
    (points) => {
      const corners = hull(points);
      fc.pre(corners.length < 3);
      const distinct = points.filter((point, i) => points.findIndex((p) => same(p, point)) === i);
      expect(corners.length).toBe(Math.min(distinct.length, 2));
      const [a, b = a] = corners;
      for (const point of points) {
        expect(a !== undefined && b !== undefined && onSegment(a, b, point)).toBe(true);
      }
    },
  );

  test.prop([
    gridPoints.chain((points) =>
      fc.tuple(fc.constant(points), fc.shuffledSubarray(points, { minLength: points.length })),
    ),
  ])("the order of the points and equal points change nothing", ([points, shuffled]) => {
    expect(hull([...shuffled, ...points])).toEqual(hull(points));
    expect(hull(shuffled)).toEqual(hull(points));
  });

  test.prop([gridPoints])("the outline of an outline is the same outline", (points) => {
    const corners = hull(points);
    expect(hull(corners)).toEqual(corners);
  });

  test.prop([gridPoints, gridPoints])("more points do not make the outline smaller", (a, b) => {
    expect(signedArea(hull([...a, ...b]))).toBeGreaterThanOrEqual(signedArea(hull(a)));
  });

  test.prop([fc.array(anyPoint, { maxLength: 12 })])(
    "points that are not on a grid are inside their outline too",
    (points) => {
      const corners = hull(points);
      fc.pre(corners.length >= 3);
      for (const point of points) {
        expect(inConvex(corners, point, 1e-9)).toBe(true);
      }
    },
  );

  it("gives the four corners of a square, counterclockwise from the lowest left point", () => {
    const points: Point[] = [
      [1, 1],
      [0, 2],
      [2, 2],
      [0, 0],
      [1, 0],
      [2, 0],
      [2, 1],
      [0, 0],
    ];
    expect(hull(points)).toEqual([
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
    ]);
  });

  it("gives nothing for no points, and one corner for one point", () => {
    expect(hull([])).toEqual([]);
    expect(hull([[3, 4]])).toEqual([[3, 4]]);
    expect(
      hull([
        [3, 4],
        [3, 4],
      ]),
    ).toEqual([[3, 4]]);
  });

  it("ignores a point that is not finite", () => {
    const points: Point[] = [
      [0, 0],
      [Number.NaN, 1],
      [4, 0],
      [1, Number.POSITIVE_INFINITY],
      [0, 3],
    ];
    expect(hull(points)).toEqual([
      [0, 0],
      [4, 0],
      [0, 3],
    ]);
  });
});

describe("signedArea", () => {
  it("is 1 for the unit square counterclockwise and -1 clockwise", () => {
    const square: Point[] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    expect(signedArea(square)).toBe(1);
    expect(signedArea([...square].reverse())).toBe(-1);
  });

  test.prop([gridPoints])("the other direction gives the opposite sign", (points) => {
    expect(signedArea([...points].reverse())).toBe(0 - signedArea(points));
  });

  test.prop([spread])("is positive for the outline of hull", (points) => {
    expect(signedArea(hull(points))).toBeGreaterThan(0);
  });

  test.prop([spread, gridPoint])("a move of all corners does not change it", (points, [dx, dy]) => {
    const corners = hull(points);
    const moved = corners.map(([x, y]): Point => [x + dx, y + dy]);
    expect(signedArea(moved)).toBe(signedArea(corners));
  });

  test.prop([between(0.1, 50), between(0.1, 50), anyPoint])(
    "is width times height for a rectangle",
    (width, height, [x, y]) => {
      const corners: Point[] = [
        [x, y],
        [x + width, y],
        [x + width, y + height],
        [x, y + height],
      ];
      expectClose(signedArea(corners), width * height, 1e-6);
    },
  );
});

describe("inConvex", () => {
  const weights = fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 14, maxLength: 14 });

  test.prop([spread, weights, fc.boolean()])(
    "a mix of the corners is inside, for both directions of the outline",
    (points, parts, clockwise) => {
      const corners = hull(points);
      const used = corners.map((_, i) => parts[i] ?? 0);
      const sum = used.reduce((a, b) => a + b, 0);
      fc.pre(sum > 0);
      const mixed: Point = [
        corners.reduce((x, corner, i) => x + (corner[0] * (used[i] ?? 0)) / sum, 0),
        corners.reduce((y, corner, i) => y + (corner[1] * (used[i] ?? 0)) / sum, 0),
      ];
      expect(inConvex(clockwise ? [...corners].reverse() : corners, mixed, 1e-9)).toBe(true);
    },
  );

  test.prop([spread, fc.nat(), between(0.01, 5), fc.boolean()])(
    "a point on the far side of an edge is outside",
    (points, edge, far, clockwise) => {
      const corners = hull(points);
      const a = corners[edge % corners.length] ?? [0, 0];
      const b = corners[(edge + 1) % corners.length] ?? [0, 0];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // For a counterclockwise outline the inside is on the left of each edge.
      const out: Point = [
        (a[0] + b[0]) / 2 + ((b[1] - a[1]) / length) * far,
        (a[1] + b[1]) / 2 - ((b[0] - a[0]) / length) * far,
      ];
      expect(inConvex(clockwise ? [...corners].reverse() : corners, out)).toBe(false);
    },
  );

  it("is false for an outline with less than three corners", () => {
    expect(inConvex([], [0, 0])).toBe(false);
    expect(
      inConvex(
        [
          [0, 0],
          [2, 0],
        ],
        [1, 0],
      ),
    ).toBe(false);
  });
});

describe("together", () => {
  /** Some convex outlines. Each can go around in each direction. */
  const outlines = fc.array(
    fc.tuple(spread, fc.boolean()).map(([points, clockwise]) => {
      const corners = hull(points);
      return clockwise ? corners.reverse() : corners;
    }),
    { minLength: 1, maxLength: 4 },
  );

  test.prop([outlines, fc.array(offGrid, { minLength: 1, maxLength: 30 })])(
    "the line goes around a point if and only if the point is inside one of the outlines",
    (parts, places) => {
      const line = together(parts);
      for (const place of places) {
        expect(winding(line, place) !== 0).toBe(parts.some((part) => inConvex(part, place)));
      }
    },
  );

  test.prop([outlines])("each corner of the line is a corner of an outline", (parts) => {
    for (const corner of together(parts)) {
      expect(parts.some((part) => part.some((point) => same(point, corner)))).toBe(true);
    }
  });

  test.prop([outlines, gridPoints])(
    "an outline with less than three corners adds nothing",
    (parts, points) => {
      const thin = points.slice(0, 2);
      expect(together([thin, ...parts, thin])).toEqual(together(parts));
    },
  );

  it("gives nothing for no outlines", () => {
    expect(together([])).toEqual([]);
    expect(together([[[0, 0]]])).toEqual([]);
  });
});
