import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { anyNumber, real } from "../test/arbitraries";
import { type Range, takeOver } from "./takeover";

const value = real(1000);
const directed = fc.record({ angle: value, reveal: value });
const range = fc
  .tuple(value, value)
  .map(([a, b]): Range => ({ min: Math.min(a, b), max: Math.max(a, b) }));

describe("takeOver", () => {
  test.prop([directed, range])(
    "without values from the person, the directed values pass through unchanged",
    (values, angle) => {
      expect(takeOver(values, { angle }, {})).toBe(values);
    },
  );

  test.prop([directed, range, value])(
    "the person's value replaces the directed value, limited to the range",
    (values, angle, chosen) => {
      const result = takeOver(values, { angle }, { angle: chosen });
      expect(result.angle).toBe(Math.min(Math.max(chosen, angle.min), angle.max));
      expect(result.reveal).toBe(values.reveal);
    },
  );

  test.prop([directed, range, value])(
    "a value without a range cannot be replaced",
    (values, angle, chosen) => {
      expect(takeOver(values, { angle }, { reveal: chosen })).toBe(values);
    },
  );

  test.prop([
    directed,
    range,
    fc.dictionary(fc.oneof(fc.string(), fc.constantFrom("angle", "reveal")), anyNumber()),
  ])("never adds a name and never gives a value that is not finite", (values, angle, overrides) => {
    const result = takeOver(values, { angle }, overrides);
    expect(Object.keys(result).sort()).toEqual(["angle", "reveal"]);
    expect(Number.isFinite(result.angle)).toBe(true);
    expect(Number.isFinite(result.reveal)).toBe(true);
  });
});
