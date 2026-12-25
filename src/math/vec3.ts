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
