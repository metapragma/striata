/**
 * Shared vector helpers. Pure: no graphics, no DOM.
 * Coordinates are mathematical: x and y span the ground plane, z points up.
 */

export type Vec3 = readonly [x: number, y: number, z: number];

export function length(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

export function subtract(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function distance(a: Vec3, b: Vec3): number {
  return length(subtract(a, b));
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

/** Multiplies each coordinate of v by k. */
export function scale(v: Vec3, k: number): Vec3 {
  return [v[0] * k, v[1] * k, v[2] * k];
}

/** The dot product. It is 0 for two vectors at a right angle. */
export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** The cross product. It is at a right angle to a and to b. cross(x, y) = z. */
export function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
