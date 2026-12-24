import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose, expectCloseVector } from "../test/approx";
import { angle, between, real, vec3 } from "../test/arbitraries";
import { cameraBasis, cameraPosition, nearness, type OrbitPose, project } from "./camera";
import { add, cross, distance, dot, length, scale, subtract, type Vec3 } from "./vec3";

const QUARTER_TURN = Math.PI / 2;

/** A whole number of quarter turns, up to two full turns in each direction. */
const quarterTurns = fc.integer({ min: -8, max: 8 }).map((n) => n * QUARTER_TURN);

/** Any yaw. One part in five is a whole number of quarter turns. */
const yaw = fc.oneof({ weight: 4, arbitrary: angle() }, { weight: 1, arbitrary: quarterTurns });

/** A pitch from 0 to π/2. One part in five is one of the two ends. */
const pitch = fc.oneof(
  { weight: 4, arbitrary: between(0, QUARTER_TURN) },
  { weight: 1, arbitrary: fc.constantFrom(0, QUARTER_TURN) },
);

// The bounds are small. The rounding errors then stay far below the tolerance
// of the comparison, also for a result that must be 0.
const point = vec3(10);
const height = between(0.5, 20);
const pose = fc.record({ target: point, yaw, pitch, height });

/** Turns v about the z axis by `turn` radians, counterclockwise seen from +z. */
function rotateZ(v: Vec3, turn: number): Vec3 {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
}

interface GridCase {
  readonly camera: OrbitPose;
  readonly point: Vec3;
}

/**
 * Cameras in eight directions, each with three pitches. For each camera, the
 * 27 points of a grid around the target. Every pattern of signs occurs, and
 * many results are 0.
 */
function gridCases(): readonly GridCase[] {
  const target: Vec3 = [1, 2, 3];
  const steps = [-1, 0, 1];
  const cases: GridCase[] = [];
  for (let eighth = 0; eighth < 8; eighth += 1) {
    for (const p of [0, QUARTER_TURN / 2, QUARTER_TURN]) {
      const camera: OrbitPose = { target, yaw: (eighth * QUARTER_TURN) / 2, pitch: p, height: 4 };
      for (const dx of steps) {
        for (const dy of steps) {
          for (const dz of steps) {
            cases.push({ camera, point: [1 + dx, 2 + dy, 3 + dz] });
          }
        }
      }
    }
  }
  return cases;
}

describe("cameraBasis", () => {
  test.prop([yaw, pitch])(
    "the vectors have length 1, are at right angles, and are right-handed",
    (y, p) => {
      const { right, up, back } = cameraBasis(y, p);
      expectClose(length(right), 1);
      expectClose(length(up), 1);
      expectClose(length(back), 1);
      expectClose(dot(right, up), 0);
      expectClose(dot(up, back), 0);
      expectClose(dot(back, right), 0);
      expectCloseVector(cross(right, up), back);
    },
  );

  it("shows the ground plane from above: +x is to the right and +y is up", () => {
    expect(cameraBasis(0, QUARTER_TURN)).toEqual({
      right: [1, 0, 0],
      up: [0, 1, 0],
      back: [0, 0, 1],
    });
  });

  it("is on the -y side at yaw 0, and a positive yaw turns it counterclockwise", () => {
    // From the side. The camera is on the -y side of the target.
    expect(cameraBasis(0, 0)).toEqual({
      right: [1, 0, 0],
      up: [0, 0, 1],
      back: [0, -1, 0],
    });
    // A quarter turn counterclockwise moves the camera to the +x side.
    expect(cameraBasis(QUARTER_TURN, 0)).toEqual({
      right: [0, 1, 0],
      up: [0, 0, 1],
      back: [1, 0, 0],
    });
    // From above, after a half turn.
    expect(cameraBasis(Math.PI, QUARTER_TURN)).toEqual({
      right: [-1, 0, 0],
      up: [0, -1, 0],
      back: [0, 0, 1],
    });
    // From the side, after a half turn. The camera is on the +y side.
    expect(cameraBasis(Math.PI, 0)).toEqual({
      right: [-1, 0, 0],
      up: [0, 0, 1],
      back: [0, 1, 0],
    });
    // From above, after a quarter turn clockwise.
    expect(cameraBasis(-QUARTER_TURN, QUARTER_TURN)).toEqual({
      right: [0, -1, 0],
      up: [1, 0, 0],
      back: [0, 0, 1],
    });
  });

  it("rounds a sine or a cosine to 0 only if it is below 1e-15", () => {
    // The sine of a very small angle is the angle.
    expect(cameraBasis(1e-15, 0).right).toEqual([1, 1e-15, 0]);
    expect(cameraBasis(9e-16, 0).right).toEqual([1, 0, 0]);
    expect(cameraBasis(0, 1e-15).back).toEqual([0, -1, 1e-15]);
    expect(cameraBasis(0, 9e-16).back).toEqual([0, -1, 0]);
    // A little less than a quarter turn. The cosine is about 3e-15.
    const almost = QUARTER_TURN - 3e-15;
    expect(Math.cos(almost)).toBeGreaterThan(1e-15);
    expect(cameraBasis(almost, 0).right[0]).toBe(Math.cos(almost));
    expect(cameraBasis(0, almost).up[2]).toBe(Math.cos(almost));
  });

  test.prop([quarterTurns, fc.constantFrom(0, QUARTER_TURN)])(
    "is exact at quarter turns: each coordinate is -1, 0 or 1",
    (y, p) => {
      const { right, up, back } = cameraBasis(y, p);
      for (const value of [...right, ...up, ...back]) {
        expect([-1, 0, 1]).toContain(value);
      }
    },
  );

  test.prop([yaw, pitch])("gives no -0", (y, p) => {
    const { right, up, back } = cameraBasis(y, p);
    for (const value of [...right, ...up, ...back]) {
      expect(Object.is(value, -0)).toBe(false);
    }
  });

  test.prop([yaw, pitch])("right has no z component", (y, p) => {
    expect(cameraBasis(y, p).right[2]).toBe(0);
  });

  test.prop([yaw, pitch])("the pitch is the elevation of the camera", (y, p) => {
    const { back } = cameraBasis(y, p);
    expectClose(Math.atan2(back[2], Math.hypot(back[0], back[1])), p);
  });
});

describe("cameraPosition", () => {
  test.prop([pose, between(0, 50)])(
    "is at the given distance from the target, behind the middle of the picture",
    (camera, d) => {
      const position = cameraPosition(camera, d);
      expectClose(distance(position, camera.target), d);
      expectClose(nearness(camera, position), d);
      expectCloseVector(project(camera, position), [0, 0]);
    },
  );

  it("is on the -y side of the target at yaw 0, and above it at pitch π/2", () => {
    const side: OrbitPose = { target: [1, 2, 3], yaw: 0, pitch: 0, height: 4 };
    expect(cameraPosition(side, 5)).toEqual([1, -3, 3]);
    // A quarter turn counterclockwise moves the camera to the +x side.
    expect(cameraPosition({ ...side, yaw: QUARTER_TURN }, 5)).toEqual([6, 2, 3]);
    expect(cameraPosition({ ...side, pitch: QUARTER_TURN }, 5)).toEqual([1, 2, 8]);
  });
});

describe("project", () => {
  test.prop([pose])("the target is in the middle of the picture", (camera) => {
    expect(project(camera, camera.target)).toEqual([0, 0]);
  });

  test.prop([pose, point, point, real(3), real(3)])(
    "is affine: a sum of offsets from the target gives the same sum in the picture",
    (camera, u, v, a, b) => {
      const at = (offset: Vec3) => project(camera, add(camera.target, offset));
      const [ux, uy] = at(u);
      const [vx, vy] = at(v);
      const sum = at(add(scale(u, a), scale(v, b)));
      expectCloseVector(sum, [a * ux + b * vx, a * uy + b * vy]);
    },
  );

  test.prop([pose, point, real(10)])(
    "a move along the viewing direction does not move the point in the picture",
    (camera, p, d) => {
      const { back } = cameraBasis(camera.yaw, camera.pitch);
      const moved = add(p, scale(back, d));
      expectCloseVector(project(camera, moved), project(camera, p));
    },
  );

  test.prop([pose, real(2)])(
    "a move of k picture heights along right or up gives x = k or y = k",
    (camera, k) => {
      const { right, up } = cameraBasis(camera.yaw, camera.pitch);
      const side = add(camera.target, scale(right, k * camera.height));
      const above = add(camera.target, scale(up, k * camera.height));
      expectCloseVector(project(camera, side), [k, 0]);
      expectCloseVector(project(camera, above), [0, k]);
    },
  );

  it("puts the top edge of the picture at y = 0.5", () => {
    const camera: OrbitPose = { target: [1, 2, 3], yaw: 0.7, pitch: 0.5, height: 4 };
    const { up } = cameraBasis(camera.yaw, camera.pitch);
    expectCloseVector(project(camera, add(camera.target, scale(up, 2))), [0, 0.5]);
  });

  test.prop([pose, point, point])(
    "keeps distances in the plane through the target that faces the camera",
    (camera, u, v) => {
      const { back } = cameraBasis(camera.yaw, camera.pitch);
      // Removes the part along back. The point is then in the plane.
      const inPlane = (offset: Vec3) =>
        add(camera.target, subtract(offset, scale(back, dot(offset, back))));
      const a = inPlane(u);
      const b = inPlane(v);
      const [ax, ay] = project(camera, a);
      const [bx, by] = project(camera, b);
      expectClose(Math.hypot(ax - bx, ay - by) * camera.height, distance(a, b));
    },
  );

  test.prop([pose, real(10)])("the z axis of the world is vertical in the picture", (camera, h) => {
    const [x, y] = project(camera, add(camera.target, [0, 0, h]));
    expectClose(x, 0);
    // At pitch = π/2 the camera sees the z axis as one point: y is 0.
    expectClose(y, (h * Math.cos(camera.pitch)) / camera.height);
  });

  test.prop([pose, point])(
    "a turn of the camera by yaw is a turn of the world by -yaw",
    (camera, p) => {
      const turnedCamera = project(camera, add(camera.target, p));
      const turnedWorld = project(
        { ...camera, yaw: 0 },
        add(camera.target, rotateZ(p, -camera.yaw)),
      );
      expectCloseVector(turnedCamera, turnedWorld);
    },
  );

  test.prop([real(), real(), between(0.01, 1000)])(
    "from above, a ground point (x, y, 0) is at x / height and y / height",
    (x, y, h) => {
      const above: OrbitPose = { target: [0, 0, 0], yaw: 0, pitch: QUARTER_TURN, height: h };
      expect(project(above, [x, y, 0])).toEqual([x / h, y / h]);
    },
  );

  it("gives 0 and not -0 for a point straight below the target", () => {
    const target: Vec3 = [1, 2, 3];
    const below: Vec3 = [1, 2, 1];
    // toBe and toEqual tell 0 from -0.
    expect(project({ target, yaw: 4, pitch: 0.5, height: 4 }, below)[0]).toBe(0);
    expect(project({ target, yaw: 2, pitch: QUARTER_TURN, height: 4 }, below)).toEqual([0, 0]);
  });

  it("gives no -0 for a grid of cameras and points", () => {
    for (const { camera, point: p } of gridCases()) {
      const [x, y] = project(camera, p);
      expect(Object.is(x, -0)).toBe(false);
      expect(Object.is(y, -0)).toBe(false);
    }
  });
});

describe("nearness", () => {
  test.prop([pose])("the target has nearness 0", (camera) => {
    expect(nearness(camera, camera.target)).toBe(0);
  });

  test.prop([pose, point, real(10), real(10), real(10)])(
    "changes only with a move along the viewing direction, by the same amount",
    (camera, p, a, b, d) => {
      const { right, up, back } = cameraBasis(camera.yaw, camera.pitch);
      const inPicture = add(scale(right, a), scale(up, b));
      const moved = add(add(p, inPicture), scale(back, d));
      expectClose(nearness(camera, moved), nearness(camera, p) + d);
    },
  );

  it("is greater for a point that is nearer to the camera", () => {
    // From above, nearness is the height above the target.
    const above: OrbitPose = { target: [1, 2, 3], yaw: 0.7, pitch: QUARTER_TURN, height: 4 };
    expect(nearness(above, [5, -6, 7])).toBe(4);
    expect(nearness(above, [5, -6, 1])).toBe(-2);
    // From the side at yaw 0, the camera is on the -y side.
    const side: OrbitPose = { ...above, yaw: 0, pitch: 0 };
    expect(nearness(side, [9, -1, 9])).toBe(3);
    expect(nearness(side, [9, 4, 9])).toBe(-2);
  });

  it("gives no -0 for a grid of cameras and points", () => {
    for (const { camera, point: p } of gridCases()) {
      expect(Object.is(nearness(camera, p), -0)).toBe(false);
    }
  });
});

// The helpers in vec3.ts that the camera uses.
describe("vector helpers", () => {
  // Coordinates from -1 to 1 keep the rounding errors far below the tolerance.
  const small = vec3(1);

  test.prop([point, point])("add and subtract undo each other", (a, b) => {
    expectCloseVector(subtract(add(a, b), b), a);
    expect(add(a, b)).toEqual(add(b, a));
  });

  test.prop([point, real(10), real(10)])(
    "scale multiplies the length and keeps the direction",
    (v, a, b) => {
      expectClose(length(scale(v, a)), Math.abs(a) * length(v));
      // With the length above, this holds only for a times v.
      expectClose(dot(scale(v, a), v), a * length(v) ** 2);
      expectCloseVector(add(scale(v, a), scale(v, b)), scale(v, a + b));
    },
  );

  test.prop([small, small, small, real(10)])(
    "dot is linear, and dot of a vector with itself is the length squared",
    (a, b, c, k) => {
      expectClose(dot(a, a), length(a) ** 2);
      expect(dot(a, b)).toBe(dot(b, a));
      expectClose(dot(add(a, b), c), dot(a, c) + dot(b, c));
      expectClose(dot(scale(a, k), b), k * dot(a, b));
    },
  );

  test.prop([small, small])(
    "cross is at a right angle to both vectors and has the right length",
    (a, b) => {
      const c = cross(a, b);
      expectClose(dot(c, a), 0);
      expectClose(dot(c, b), 0);
      // The length is the area of the parallelogram of a and b.
      expectClose(length(c) ** 2 + dot(a, b) ** 2, length(a) ** 2 * length(b) ** 2);
      expectCloseVector(cross(b, a), scale(c, -1));
    },
  );

  it("cross is right-handed: x cross y is z", () => {
    expect(cross([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
    expect(cross([0, 1, 0], [0, 0, 1])).toEqual([1, 0, 0]);
    expect(cross([0, 0, 1], [1, 0, 0])).toEqual([0, 1, 0]);
  });
});
