/**
 * Placeholder scene: rotate a vector about the z axis.
 *
 * Pure mathematics. No graphics imports and no DOM. The view draws only what
 * `model` returns.
 */
import { length, type Vec3 } from "../../math/vec3";

export const TAU = 2 * Math.PI;

/** The vector that the scene starts with. */
export const START: Vec3 = [2, 0, 1];

/** Rotates v about the z axis by `angle` radians, counterclockwise seen from +z. */
export function rotateAboutZ(v: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
}

/**
 * Points on the path of v while the angle goes from 0 to `angle`.
 * The first point is v and the last point is the rotated vector.
 */
export function arc(v: Vec3, angle: number, segments: number): readonly Vec3[] {
  const count = Math.max(1, Math.trunc(segments));
  const points: Vec3[] = [];
  for (let i = 0; i < count; i += 1) {
    points.push(rotateAboutZ(v, (angle * i) / count));
  }
  // The last point uses the angle itself, so that it is exactly the rotated vector.
  points.push(rotateAboutZ(v, angle));
  return points;
}

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type RotationParams = {
  /** Radians. */
  readonly angle: number;
  /** 0 hides the circle of constant length, 1 shows it completely. */
  readonly circle: number;
};

export interface RotationModel {
  readonly original: Vec3;
  readonly rotated: Vec3;
  /** Radians. */
  readonly angle: number;
  /** Length of the original vector and of the rotated vector. */
  readonly length: number;
  /** Path of the tip from the original vector to the rotated vector. */
  readonly path: readonly Vec3[];
  /** The part of the full circle that is shown. Empty while `circle` is 0. */
  readonly circle: readonly Vec3[];
}

const SEGMENTS_PER_TURN = 96;

export function model(params: RotationParams): RotationModel {
  const rotated = rotateAboutZ(START, params.angle);
  const shown = Math.min(Math.max(params.circle, 0), 1);
  const turns = Math.abs(params.angle) / TAU;
  return {
    original: START,
    rotated,
    angle: params.angle,
    length: length(rotated),
    path: arc(START, params.angle, Math.max(2, Math.ceil(turns * SEGMENTS_PER_TURN))),
    circle: shown === 0 ? [] : arc(rotated, shown * TAU, Math.ceil(shown * SEGMENTS_PER_TURN)),
  };
}
