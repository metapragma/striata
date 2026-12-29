/**
 * Comparison of numbers that come from floating-point calculation.
 *
 * Use these in place of toBeCloseTo, which has a fixed absolute tolerance of
 * 0.005: too coarse for small values and too strict for large values.
 */
import { expect } from "vitest";

const RELATIVE = 1e-9;
const ABSOLUTE = 1e-12;

/** True if |a - b| is small against the size of a and b. NaN is close to nothing. */
export function isClose(a: number, b: number, relative = RELATIVE, absolute = ABSOLUTE): boolean {
  if (a === b) {
    return true;
  }
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return false;
  }
  return Math.abs(a - b) <= absolute + relative * Math.max(Math.abs(a), Math.abs(b));
}

/**
 * True if the distance between two vectors is small against their lengths.
 * The comparison is for the whole vector: a component that must be 0 can be
 * 1e-14 after a calculation, and a relative comparison of components fails then.
 */
export function isCloseVector(
  a: readonly number[],
  b: readonly number[],
  relative = RELATIVE,
  absolute = ABSOLUTE,
): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let difference = 0;
  let sizeA = 0;
  let sizeB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i] ?? Number.NaN;
    const y = b[i] ?? Number.NaN;
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return false;
    }
    difference += (x - y) ** 2;
    sizeA += x * x;
    sizeB += y * y;
  }
  return Math.sqrt(difference) <= absolute + relative * Math.sqrt(Math.max(sizeA, sizeB));
}

export function expectClose(actual: number, expected: number, relative = RELATIVE): void {
  if (!isClose(actual, expected, relative)) {
    expect.fail(`Expected ${actual} to be close to ${expected}.`);
  }
}

export function expectCloseVector(
  actual: readonly number[],
  expected: readonly number[],
  relative = RELATIVE,
): void {
  if (!isCloseVector(actual, expected, relative)) {
    expect.fail(`Expected [${actual.join(", ")}] to be close to [${expected.join(", ")}].`);
  }
}
