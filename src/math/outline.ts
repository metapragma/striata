/**
 * Outlines for the soft surfaces of a flat drawing. An outline is a list of
 * places around the surface. A round corner is a row of short straight parts.
 *
 * Pure: no graphics, no DOM.
 */
import { between, type Place } from "./drawing";
import { mix } from "./motion";

/**
 * A round corner is this near to a true circle, in hundredths of the picture
 * height. This is much less than one pixel, so nobody sees the straight parts.
 */
const ROUND_ERROR = 0.002;
/** The count of straight parts along the way of a strip. */
const WAY_PARTS = 48;

/** The head of an arrow uses at most this part of its way. */
const HEAD_PART = 0.8;

const QUARTER_TURN = Math.PI / 2;

/**
 * A quarter of a circle with the radius 1, from the right to below, by the count of its parts.
 * A picture has some hundred corners, and its film has 60 pictures in a second. So each quarter
 * is calculated one time.
 */
const quarters = new Map<number, readonly Place[]>();

/** The quarter of the circle for a round corner. A large corner has more parts than a small one. */
function quarterFor(radius: number): readonly Place[] {
  // The middle of a straight part with the angle a is about radius * a * a / 8 inside of the circle.
  const parts = Math.max(1, Math.ceil(QUARTER_TURN * Math.sqrt(radius / (8 * ROUND_ERROR))));
  const known = quarters.get(parts);
  if (known !== undefined) {
    return known;
  }
  const quarter = Array.from({ length: parts + 1 }, (_, i): Place => {
    const angle = (i / parts) * QUARTER_TURN;
    return [Math.cos(angle), Math.sin(angle)];
  });
  quarters.set(parts, quarter);
  return quarter;
}

/** The radius of each corner of a box, from the upper left corner on, with the clock. */
export type Radii = readonly [
  upperLeft: number,
  upperRight: number,
  lowerRight: number,
  lowerLeft: number,
];

/**
 * A box with round corners. `at` is its middle. If the corners need more room
 * than a side has, all of them get smaller in the same way.
 */
export function roundedBox(
  [x, y]: Place,
  [width, height]: readonly [width: number, height: number],
  [a, b, c, d]: Radii,
): readonly Place[] {
  const fits = (room: number, need: number): number => (need > room ? room / need : 1);
  const share = Math.min(
    fits(width, a + b),
    fits(height, b + c),
    fits(width, c + d),
    fits(height, d + a),
  );
  const places: Place[] = [];
  /** Adds the corner at one side to the right (1) or left (-1), and below (1) or above (-1). */
  const corner = (radius: number, right: number, below: number) => {
    const r = radius * share;
    const middleX = x + right * (width / 2 - r);
    const middleY = y + below * (height / 2 - r);
    if (r <= 0) {
      places.push([middleX, middleY]);
      return;
    }
    // With the clock, two of the corners start at the side, and the other two above or below.
    const fromSide = right === below;
    // The tests and the film ask for many thousand corners in a second, so this is a plain loop.
    const quarter = quarterFor(r);
    for (let i = 0; i < quarter.length; i += 1) {
      const place = quarter[i] as Place;
      const [dx, dy] = [place[fromSide ? 0 : 1], place[fromSide ? 1 : 0]];
      places.push([middleX + right * r * dx, middleY + below * r * dy]);
    }
  };
  corner(a, -1, -1);
  corner(b, 1, -1);
  corner(c, 1, 1);
  corner(d, -1, 1);
  return places;
}

/** A line along a way, from one x to another: at each x, it is at the height `way(x)`. */
export function lineAlong(
  way: (x: number) => number,
  [start, end]: readonly [start: number, end: number],
): readonly Place[] {
  return Array.from({ length: WAY_PARTS + 1 }, (_, i): Place => {
    const x = mix(start, end, i / WAY_PARTS);
    return [x, way(x)];
  });
}

/** The first part of a way with corners. `part` 0: only its start. 1: the whole way. */
export function startOfWay(way: readonly Place[], part: number): readonly Place[] {
  const lengths = way.slice(1).map(([x, y], i) => {
    const [fromX, fromY] = way[i] ?? [x, y];
    return Math.hypot(x - fromX, y - fromY);
  });
  let left = part * lengths.reduce((sum, length) => sum + length, 0);
  const places = way.slice(0, 1);
  lengths.forEach((length, i) => {
    const [from, to] = [way[i], way[i + 1]];
    if (left <= 0 || length === 0 || from === undefined || to === undefined) {
      return;
    }
    places.push(between(from, to, Math.min(1, left / length)));
    left -= length;
  });
  return places;
}

/**
 * A strip that follows a way: at each x from `start` to `end`, its middle is at
 * the height `way(x)`. The start at the left has two round corners. The end is
 * upright. On a flat way, a strip is a box.
 */
export function strip(
  way: (x: number) => number,
  [start, end]: readonly [start: number, end: number],
  halfHeight: number,
  radius: number,
): readonly Place[] {
  const r = Math.min(radius, halfHeight, end - start);
  const sections = [
    ...quarterFor(r).map(([right, below]) => [
      start + r * (1 - right),
      halfHeight - r * (1 - below),
    ]),
    ...Array.from({ length: WAY_PARTS }, (_, i) => [
      start + r + ((i + 1) / WAY_PARTS) * (end - start - r),
      halfHeight,
    ]),
  ].map(([x = 0, half = 0]) => ({ x, half, middle: way(x) }));
  return [
    ...sections.map(({ x, half, middle }): Place => [x, middle - half]),
    ...sections.reverse().map(({ x, half, middle }): Place => [x, middle + half]),
  ];
}

/**
 * The part of an outline from the upright line at `left` to the upright line at
 * `right`. Use it for a surface that grows, or that comes out from behind an edge.
 */
export function cutOut(outline: readonly Place[], left: number, right: number): readonly Place[] {
  return keep(
    keep(outline, ([x]) => x - left),
    ([x]) => right - x,
  );
}

/** The part of an outline where `inside` is not below 0. `inside` must change evenly along a line. */
function keep(outline: readonly Place[], inside: (place: Place) => number): readonly Place[] {
  return outline.flatMap((place, i) => {
    const next = outline[(i + 1) % outline.length] ?? place;
    const [here, there] = [inside(place), inside(next)];
    return [
      ...(here >= 0 ? [place] : []),
      ...(here * there < 0 ? [between(place, next, here / (here - there))] : []),
    ];
  });
}

/** The form of an arrow: the width of its line, and the length and the width of its head. */
export interface ArrowForm {
  readonly width: number;
  readonly head: readonly [length: number, width: number];
}

/**
 * An arrow along a way, from its first place to its last one. The head is at the
 * end. On a way that is too short for it, all of the arrow gets smaller. On a way
 * without a length, there is no arrow, and the outline is empty.
 */
export function arrowAlong(way: readonly Place[], { width, head }: ArrowForm): readonly Place[] {
  const parts = way.slice(1).flatMap((to, i) => {
    const from = way[i] ?? to;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return length > 0 ? [{ from, to, length }] : [];
  });
  const long = parts.reduce((sum, { length }) => sum + length, 0);
  const last = parts.at(-1);
  if (last === undefined) {
    return [];
  }
  // The head uses at most this part of the way.
  const share = Math.min(1, (HEAD_PART * long) / head[0]);
  const neck = long - share * head[0];
  const shaft: { at: Place; side: Place }[] = [];
  let done = 0;
  for (const { from, to, length } of parts) {
    const side: Place = [(to[1] - from[1]) / length, (from[0] - to[0]) / length];
    if (done < neck) {
      const end = between(from, to, Math.min(1, (neck - done) / length));
      shaft.push({ at: from, side }, { at: end, side });
    }
    done += length;
  }
  const beside =
    (sign: number, half: number) =>
    (item: { at: Place; side: Place }): Place => [
      item.at[0] + sign * half * item.side[0],
      item.at[1] + sign * half * item.side[1],
    ];
  const [thin, wide] = [(share * width) / 2, (share * head[1]) / 2];
  const base = shaft.slice(-1);
  return [
    ...shaft.map(beside(1, thin)),
    ...base.map(beside(1, wide)),
    last.to,
    ...base.map(beside(-1, wide)),
    ...shaft.reverse().map(beside(-1, thin)),
  ];
}

/** A box: its upper left corner, and its lower right corner. */
export type Box = readonly [from: Place, to: Place];

/** The parts of a line that are not behind a box. */
export function besideBox(points: readonly Place[], box: Box): readonly (readonly Place[])[] {
  const parts: Place[][] = [];
  let part: Place[] = [];
  const close = () => {
    if (part.length > 1) {
      parts.push(part);
    }
    part = [];
  };
  points.slice(1).forEach((b, i) => {
    const a = points[i] ?? b;
    const at = (k: number): Place => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
    const hidden = behind(a, b, box);
    if (hidden === null) {
      part.push(...(part.length === 0 ? [a, b] : [b]));
      return;
    }
    const [start, end] = hidden;
    if (start > 0) {
      part.push(...(part.length === 0 ? [a] : []), at(start));
    }
    close();
    if (end < 1) {
      part.push(at(end), b);
    }
  });
  close();
  return parts;
}

/** The part of the straight line from `a` to `b` that is behind a box, from 0 to 1. */
function behind(a: Place, b: Place, [from, to]: Box): readonly [number, number] | null {
  let [start, end] = [0, 1];
  for (const axis of [0, 1] as const) {
    const way = b[axis] - a[axis];
    if (way === 0) {
      if (a[axis] <= from[axis] || a[axis] >= to[axis]) {
        return null;
      }
      continue;
    }
    const [one, other] = [(from[axis] - a[axis]) / way, (to[axis] - a[axis]) / way];
    start = Math.max(start, Math.min(one, other));
    end = Math.min(end, Math.max(one, other));
  }
  return start < end ? [start, end] : null;
}
