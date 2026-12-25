/**
 * The shapes of the line between two tuples: a curve between two tables, and
 * a line with one right angle in a grid.
 *
 * Pure: no graphics, no DOM. A place is x to the right and y down, in
 * hundredths of the picture height.
 */
import { mix, unit } from "../../../math/motion";

export type Place = readonly [x: number, y: number];

/** A path has this many parts of equal length in its parameter. An even number: the middle point is the corner. */
const PARTS = 32;

export function between(a: Place, b: Place, k: number): Place {
  return [mix(a[0], b[0], k), mix(a[1], b[1], k)];
}

export function shifted(place: Place, dx: number, dy: number): Place {
  return [place[0] + dx, place[1] + dy];
}

type Controls = readonly [Place, Place, Place, Place];

/** The point where the column of `a` crosses the row of `b`. */
function corner(a: Place, b: Place): Place {
  return [a[0], b[1]];
}

/** The controls of a curve that leaves `a` and arrives at `b` in the direction of the rows, so it reads as a part of both rows. */
function flat(a: Place, b: Place): Controls {
  const reach = (b[0] - a[0]) * 0.45;
  return [a, shifted(a, reach, 0), shifted(b, -reach, 0), b];
}

/** A line from `a` straight up or down to the height of `b`, then straight to `b`. Its middle point is the corner. */
function elbow(a: Place, b: Place): readonly Place[] {
  const half = PARTS / 2;
  const middle = corner(a, b);
  return Array.from({ length: PARTS + 1 }, (_, i) =>
    i <= half ? between(a, middle, i / half) : between(middle, b, (i - half) / half),
  );
}

/**
 * The line from `a` to `b`. At bend 0 it is a curve between two rows. At bend
 * 1 it has one right angle: the middle point is the corner. In the first half
 * of the way the curve leans into the corner, and then it gets sharp.
 */
export function path(a: Place, b: Place, bend: number): readonly Place[] {
  const [p0, p1, p2, p3] = flat(a, b);
  const lean = unit(bend * 2);
  const middle = corner(a, b);
  const controls: Controls = [p0, between(p1, middle, lean), between(p2, middle, lean), p3];
  const line = Array.from({ length: PARTS + 1 }, (_, i) => bezier(controls, i / PARTS));
  return blend(line, elbow(a, b), unit(bend * 2 - 1));
}

/** The path that is the part `k` of the way from the path `p` to the path `q`. At 0 and 1 it is one of them, exactly. */
function blend(p: readonly Place[], q: readonly Place[], k: number): readonly Place[] {
  if (k <= 0) {
    return p;
  }
  if (k >= 1) {
    return q;
  }
  return p.map((point, i) => between(point, q[i] ?? point, k));
}

/** The outline of a strip around a path, `reach` away from it on both sides. */
export function strip(points: readonly Place[], reach: number): readonly Place[] {
  const side = (sign: number): Place[] =>
    points.map((point, i) => {
      // The direction of the path here, from the point before to the point after.
      const [x0, y0] = points[Math.max(i - 1, 0)] ?? point;
      const [x1, y1] = points[Math.min(i + 1, points.length - 1)] ?? point;
      const length = Math.max(Math.hypot(x1 - x0, y1 - y0), 1e-9);
      const k = (sign * reach) / length;
      return shifted(point, -(y1 - y0) * k, (x1 - x0) * k);
    });
  return [...side(-1), ...side(1).reverse()];
}

function bezier([a, b, c, d]: Controls, k: number): Place {
  const ab = between(a, b, k);
  const bc = between(b, c, k);
  const cd = between(c, d, k);
  return between(between(ab, bc, k), between(bc, cd, k), k);
}
