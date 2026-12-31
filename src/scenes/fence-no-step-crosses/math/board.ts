/**
 * A robot on a board of points that has no end. It has three steps, and each of them is the same at each
 * point. A set of points is good if the start is in it, the hole is not in it, and no step leads out of it.
 */

export type Point = readonly [x: number, y: number];

export const START: Point = [0, 0];
export const HOLE: Point = [-1, 1];
/** Two steps go along the fence, one in each direction. The third one goes away from it. */
export const STEPS = [
  [2, 1],
  [-2, -1],
  [1, -1],
] as const satisfies readonly Point[];

export const isSame = (a: Point, b: Point): boolean => a[0] === b[0] && a[1] === b[1];
export const after = ([x, y]: Point, [right, up]: Point): Point => [x + right, y + up];
const before = ([x, y]: Point, [right, up]: Point): Point => [x - right, y - up];

/**
 * How far a point is below the row of the start. Behind this row, it is less than 0. The first two steps do
 * not change it, and the third one adds `ROW`. So no step makes it less.
 */
export const depthOf = ([x, y]: Point): number => x - 2 * y;
export const ROW = 3;
/** The place of the fence, as a depth: in the middle between the row of the start and the row of the hole. */
export const FENCE = -ROW / 2;

/** The sets that a person can choose. */
export const SETS = ["fence", "rows", "all"] as const;
export type SetName = (typeof SETS)[number];

/** The robot can come to these points: whole rows below the start. */
export const canReach = (point: Point): boolean =>
  depthOf(point) >= 0 && depthOf(point) % ROW === 0;

export const isIn = (set: SetName, hole: Point, point: Point): boolean =>
  ({
    fence: depthOf(point) > FENCE,
    rows: canReach(point),
    all: !isSame(point, hole),
  })[set];

/** The points from which one step leads to the hole. */
export const pointsBefore = (hole: Point): readonly Point[] =>
  STEPS.map((step) => before(hole, step));

/** How many steps lead out of the set, on the whole board. */
export const stepsOut = (set: SetName, hole: Point): number =>
  // The other two sets have no such step: no step makes the depth less, and it changes only by whole rows.
  set === "all" ? pointsBefore(hole).length : 0;

/** The part of the board from one point to another one. */
export type Part = readonly [from: Point, to: Point];
export const isInPart = ([x, y]: Point, [[left, low], [right, high]]: Part): boolean =>
  x >= left && x <= right && y >= low && y <= high;

/** All points of a part of the board, row after row. */
export const pointsOf = ([[left, low], [right, high]]: Part): readonly Point[] =>
  Array.from({ length: high - low + 1 }, (_, row) =>
    Array.from({ length: right - left + 1 }, (_, i): Point => [left + i, high - row]),
  ).flat();

/** With how many steps the robot can come to a point at the earliest. Null: with no number of steps. */
export function fewestSteps(point: Point): number | null {
  if (!canReach(point)) {
    return null;
  }
  // Each step away from the fence goes one down, so the other steps must bring the point back to its height.
  const down = depthOf(point) / ROW;
  return down + Math.abs(point[1] + down);
}

/** A shortest run from the start to a point that does not leave a part of the board. Null: there is none. */
export function runTo(end: Point, part: Part): readonly Point[] | null {
  const seen: Point[] = [START];
  let runs: (readonly Point[])[] = [[START]];
  while (runs.length > 0) {
    const found = runs.find((run) => isSame(run.at(-1) ?? START, end));
    if (found !== undefined) {
      return found;
    }
    runs = runs.flatMap((run) =>
      STEPS.flatMap((step) => {
        const next = after(run.at(-1) ?? START, step);
        if (!isInPart(next, part) || seen.some((point) => isSame(point, next))) {
          return [];
        }
        seen.push(next);
        return [[...run, next]];
      }),
    );
  }
  return null;
}

/** How many different runs have this number of steps. */
export const runsOf = (steps: number): number => STEPS.length ** steps;
