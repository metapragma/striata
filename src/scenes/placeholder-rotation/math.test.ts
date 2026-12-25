import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { length } from "../../math/vec3";
import { expectClose, expectCloseVector } from "../../test/approx";
import { angle, between, vec3 } from "../../test/arbitraries";
import { arc, model, rotateAboutZ, START, TAU } from "./math";

describe("rotateAboutZ", () => {
  test.prop([vec3(), angle()])("does not change the length", (v, a) => {
    expectClose(length(rotateAboutZ(v, a)), length(v));
  });

  test.prop([vec3(), angle()])("does not change the z coordinate", (v, a) => {
    expect(rotateAboutZ(v, a)[2]).toBe(v[2]);
  });

  test.prop([vec3(), angle(), angle()])(
    "a rotation by a and then by b is a rotation by a + b",
    (v, a, b) => {
      expectCloseVector(rotateAboutZ(rotateAboutZ(v, a), b), rotateAboutZ(v, a + b));
    },
  );

  test.prop([vec3(), angle()])("a rotation back by the same angle gives the start", (v, a) => {
    expectCloseVector(rotateAboutZ(rotateAboutZ(v, a), -a), v);
  });

  test.prop([vec3()])("a rotation by 0 changes nothing, and a full turn comes back", (v) => {
    expectCloseVector(rotateAboutZ(v, 0), v, 0);
    expectCloseVector(rotateAboutZ(v, TAU), v);
  });

  it("sends the x axis to the y axis with a quarter turn", () => {
    expectCloseVector(rotateAboutZ([1, 0, 0], TAU / 4), [0, 1, 0]);
    expectCloseVector(rotateAboutZ([0, 1, 0], TAU / 4), [-1, 0, 0]);
  });
});

describe("arc", () => {
  const segments = fc.integer({ min: 1, max: 200 });

  test.prop([vec3(), angle(), segments])(
    "starts at the vector and ends at the rotated vector",
    (v, a, n) => {
      const points = arc(v, a, n);
      expect(points).toHaveLength(n + 1);
      expectCloseVector(points[0] ?? [], v, 0);
      expect(points[n]).toEqual(rotateAboutZ(v, a));
    },
  );

  test.prop([vec3(), angle(), segments])(
    "goes in equal steps in the direction of the angle",
    (v, a, n) => {
      arc(v, a, n).forEach((point, i) => {
        expectCloseVector(point, rotateAboutZ(v, (a * i) / n));
      });
    },
  );

  test.prop([vec3(), angle(), segments])(
    "every point has the same length and the same height as the vector",
    (v, a, n) => {
      for (const point of arc(v, a, n)) {
        expectClose(length(point), length(v));
        expect(point[2]).toBe(v[2]);
      }
    },
  );
});

describe("model", () => {
  const reveal = between(-1, 2);

  test.prop([angle(), reveal])(
    "the rotated vector has the length of the original vector",
    (a, circle) => {
      const m = model({ angle: a, circle });
      expect(m.original).toEqual(START);
      expect(m.angle).toBe(a);
      expect(m.rotated).toEqual(rotateAboutZ(START, a));
      expectClose(m.length, length(START));
      expectClose(length(m.rotated), length(m.original));
    },
  );

  test.prop([angle(), reveal])(
    "the path goes from the original vector to the rotated vector",
    (a, circle) => {
      const m = model({ angle: a, circle });
      expect(m.path.length).toBeGreaterThanOrEqual(2);
      expectCloseVector(m.path[0] ?? [], m.original, 0);
      expect(m.path.at(-1)).toEqual(m.rotated);
      const last = m.path.length - 1;
      m.path.forEach((point, i) => {
        expectCloseVector(point, rotateAboutZ(START, (a * i) / last));
      });
    },
  );

  test.prop([angle(), reveal])(
    "the circle is hidden at 0, starts at the rotated vector, and closes at 1",
    (a, circle) => {
      const m = model({ angle: a, circle });
      if (circle <= 0) {
        expect(m.circle).toEqual([]);
        return;
      }
      expect(m.circle.length).toBeGreaterThanOrEqual(2);
      expectCloseVector(m.circle[0] ?? [], m.rotated, 0);
      for (const point of m.circle) {
        expectClose(length(point), m.length);
      }
      // The shown part grows with the parameter, up to one full turn.
      const shown = Math.min(circle, 1) * TAU;
      expectCloseVector(m.circle.at(-1) ?? [], rotateAboutZ(m.rotated, shown));
      if (circle >= 1) {
        expectCloseVector(m.circle.at(-1) ?? [], m.rotated);
      }
    },
  );
});
