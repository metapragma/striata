/**
 * Random inputs for property tests of mathematics.
 *
 * Use these in place of fc.double with bounds. fc.double is uniform over bit
 * patterns, so most of its values in a bounded range are almost 0, and a
 * property then passes on wrong geometry code.
 */
import { fc } from "@fast-check/vitest";
import type { Vec3 } from "../math/vec3";

const GRID = 2 ** 30;

/**
 * A real number from -bound to bound, uniform in value.
 * One part in five is a whole number, so that 0, 1, -1 and the bounds occur
 * and a failure shrinks to a case that is easy to read.
 */
export function real(bound = 1000): fc.Arbitrary<number> {
  const whole = Math.floor(bound);
  return fc.oneof(
    { withCrossShrink: true },
    { weight: 1, arbitrary: fc.integer({ min: -whole, max: whole }) },
    {
      weight: 4,
      arbitrary: fc.integer({ min: -GRID, max: GRID }).map((n) => (n / GRID) * bound),
    },
  );
}

/** A real number from min to max, uniform in value. Both ends can occur. */
export function between(min: number, max: number): fc.Arbitrary<number> {
  return fc.integer({ min: 0, max: GRID }).map((n) => min + (n / GRID) * (max - min));
}

/** An angle in radians, up to some full turns in each direction. */
export function angle(turns = 4): fc.Arbitrary<number> {
  return real(turns * 2 * Math.PI);
}

export function vec3(bound = 1000): fc.Arbitrary<Vec3> {
  return fc.tuple(real(bound), real(bound), real(bound));
}

/** Any number at all: also NaN, the infinities and -0. For code that must not break on bad input. */
export function anyNumber(): fc.Arbitrary<number> {
  return fc.double();
}
