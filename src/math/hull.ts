/**
 * The convex hull of points in a plane. Pure: no graphics, no DOM.
 *
 * The picture of a box, seen by a camera without perspective, is the convex
 * hull of its eight corners in the picture.
 */

export type Point = readonly [x: number, y: number];

/**
 * Twice the area of the triangle o, a, b, with a sign. It is positive when
 * the turn from o→a to o→b is counterclockwise, with x to the right and y up.
 */
function turn(o: Point, a: Point, b: Point): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

/**
 * The corners of the smallest convex outline that holds all the points. The
 * corners go around one time, counterclockwise with x to the right and y up.
 * A point on a straight edge between two corners is not a corner. Points that
 * are not finite are ignored. One point gives one corner, and points on one
 * line give the two ends.
 */
export function hull(points: readonly Point[]): Point[] {
  const sorted = points
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .filter((point, i, all) => {
      const before = all[i - 1];
      return before === undefined || before[0] !== point[0] || before[1] !== point[1];
    });
  if (sorted.length < 3) {
    return sorted;
  }
  /** One half of the outline: the points in the given order that never turn clockwise. */
  const half = (ordered: readonly Point[]): Point[] => {
    const chain: Point[] = [];
    for (const point of ordered) {
      for (;;) {
        const last = chain[chain.length - 1];
        const before = chain[chain.length - 2];
        if (last === undefined || before === undefined || turn(before, last, point) > 0) {
          break;
        }
        chain.pop();
      }
      chain.push(point);
    }
    // The last point of one half is the first point of the other half.
    chain.pop();
    return chain;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** The area inside an outline, with a sign: positive for corners that go counterclockwise, with x to the right and y up. */
export function signedArea(outline: readonly Point[]): number {
  let twice = 0;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length] ?? a;
    twice += a[0] * b[1] - b[0] * a[1];
  });
  return twice / 2;
}

/** True if the point is inside the outline or on its edge. The outline is convex. Its corners can go around in each direction. */
export function inConvex(outline: readonly Point[], point: Point, slack = 0): boolean {
  if (outline.length < 3) {
    return false;
  }
  const sign = signedArea(outline) >= 0 ? 1 : -1;
  return outline.every((a, i) => {
    const b = outline[(i + 1) % outline.length] ?? a;
    const side = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return sign * turn(a, b, point) >= -slack * side;
  });
}

/**
 * One closed line around some outlines, for a CSS polygon. It goes around
 * each outline in the same direction and comes back to the start of the first
 * outline after each one. The way between two outlines is used in both
 * directions, so it holds no area. With the rule "nonzero", a point is then
 * inside the line if it is inside one of the outlines.
 */
export function together(outlines: readonly (readonly Point[])[]): Point[] {
  const parts = outlines
    .filter((outline) => outline.length >= 3)
    .map((outline) => (signedArea(outline) < 0 ? [...outline].reverse() : outline));
  const home = parts[0]?.[0];
  if (home === undefined) {
    return [];
  }
  return parts.flatMap((part) => {
    const start = part[0] ?? home;
    return [...part, start, home];
  });
}
