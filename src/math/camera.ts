/**
 * A camera without perspective (orthographic) that looks at a target.
 * It tells where a point of the 3D scene is in the picture, so that text on
 * the page can be placed at that point.
 *
 * Pure: no graphics, no DOM. The stage sets the real 3D camera from the same
 * pose, so the conventions in this file must not change.
 */
import { add, dot, scale, subtract, type Vec3 } from "./vec3";

/** A camera without perspective that looks at a target. */
export interface OrbitPose {
  /** The point in the middle of the picture. */
  readonly target: Vec3;
  /** Radians. A turn about the z axis. At 0 the camera is on the -y side of the target. A positive value turns the camera counterclockwise, seen from +z. */
  readonly yaw: number;
  /** Radians, from 0 to π/2. The elevation of the camera above the ground plane. At π/2 the camera looks straight down. */
  readonly pitch: number;
  /** How many world units fit between the bottom and the top of the picture. Greater than 0. */
  readonly height: number;
}

/** Three unit vectors, each at a right angle to the other two. */
export interface CameraBasis {
  /** To the right in the picture. */
  readonly right: Vec3;
  /** Up in the picture. */
  readonly up: Vec3;
  /** From the target to the camera. */
  readonly back: Vec3;
}

/** A sine or a cosine with an absolute size below this counts as 0. */
const ROUNDING = 1e-15;

/**
 * The sine and the cosine of an angle. A result with an absolute size below
 * 1e-15 is rounded to 0: Math.cos(Math.PI / 2) is 6e-17, not 0. With this, a
 * whole number of quarter turns gives exact vectors, up to two full turns in
 * each direction.
 */
function sinCos(angle: number): readonly [sin: number, cos: number] {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  return [Math.abs(sin) < ROUNDING ? 0 : sin, Math.abs(cos) < ROUNDING ? 0 : cos];
}

/**
 * Turns -0 into 0. Then a test can compare a result with exact numbers.
 * Without it, a point straight below the target can get -0 in place of 0.
 */
function noMinusZero(value: number): number {
  return value === 0 ? 0 : value;
}

/**
 * The directions of the picture in the world.
 *
 * For yaw = 0: right = (1, 0, 0), up = (0, sin(pitch), cos(pitch)) and
 * back = (0, -cos(pitch), sin(pitch)). For another yaw, all three are turned
 * about the z axis by yaw, counterclockwise seen from +z.
 *
 * For yaw = 0 and pitch = π/2, the picture is the ground plane seen from
 * above, with +x to the right and +y up.
 */
export function cameraBasis(yaw: number, pitch: number): CameraBasis {
  const [sinYaw, cosYaw] = sinCos(yaw);
  const [sinPitch, cosPitch] = sinCos(pitch);
  return {
    right: [cosYaw, sinYaw, 0],
    up: [noMinusZero(-sinYaw * sinPitch), noMinusZero(cosYaw * sinPitch), cosPitch],
    back: [noMinusZero(sinYaw * cosPitch), noMinusZero(-cosYaw * cosPitch), sinPitch],
  };
}

/** The place of the camera at a given distance from the target. */
export function cameraPosition(pose: OrbitPose, distance: number): Vec3 {
  const { back } = cameraBasis(pose.yaw, pose.pitch);
  return add(pose.target, scale(back, distance));
}

/** Where a point is in the picture: x to the right and y up, from the middle of the picture, in units of the picture height. The top edge is y = 0.5. */
export function project(pose: OrbitPose, point: Vec3): readonly [x: number, y: number] {
  const { right, up } = cameraBasis(pose.yaw, pose.pitch);
  const offset = subtract(point, pose.target);
  return [
    noMinusZero(dot(offset, right) / pose.height),
    noMinusZero(dot(offset, up) / pose.height),
  ];
}

/** How near a point is to the camera, in world units along the viewing direction. A greater value is nearer. The target has 0. */
export function nearness(pose: OrbitPose, point: Vec3): number {
  const { back } = cameraBasis(pose.yaw, pose.pitch);
  return noMinusZero(dot(subtract(point, pose.target), back));
}
