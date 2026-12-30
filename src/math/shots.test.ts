import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { isClose } from "../test/approx";
import { between, real } from "../test/arbitraries";
import { afterOther, forAll, lit, numberOf, shotAt } from "./shots";

const films = fc.array(fc.record({ a: real(100), b: fc.record({ c: real(100) }) }), {
  minLength: 1,
  maxLength: 6,
});

describe("shotAt", () => {
  test.prop([films, fc.nat(5)])("is the shot itself at a whole number", (shots, n) => {
    const i = n % shots.length;
    expect(shotAt(shots, i)).toEqual(shots[i]);
  });

  test.prop([films, between(-3, 9)])(
    "stays between the two shots, also outside of the film",
    (shots, at) => {
      const place = Math.min(Math.max(at, 0), shots.length - 1);
      const [one, two] = [shots[Math.floor(place)], shots[Math.ceil(place)]];
      const now = shotAt(shots, at).b.c;
      const [low, high] = [one?.b.c ?? 0, two?.b.c ?? 0].sort((a, b) => a - b);
      expect(now).toBeGreaterThanOrEqual((low ?? 0) - 1e-9);
      expect(now).toBeLessThanOrEqual((high ?? 0) + 1e-9);
    },
  );

  test.prop([films, fc.nat(4)])(
    "is in the middle of two shots at the middle of the way",
    (shots, n) => {
      fc.pre(shots.length > 1);
      const i = n % (shots.length - 1);
      const [one, two] = [shots[i], shots[i + 1]];
      expect(isClose(shotAt(shots, i + 0.5).a, ((one?.a ?? 0) + (two?.a ?? 0)) / 2)).toBe(true);
    },
  );

  it("needs a shot", () => {
    expect(() => shotAt([], 0)).toThrow("no shots");
  });
});

describe("the small helpers", () => {
  it("find a shot by its name, and refuse a name that is not there or is there two times", () => {
    expect(numberOf(["a", "b"], "b")).toBe(1);
    expect(() => numberOf(["a", "b"], "c")).toThrow('one shot "c"');
    expect(() => numberOf(["a", "a"], "a")).toThrow('one shot "a"');
  });

  it("give one number for each key", () => {
    expect(forAll(["x", "yy"], (key) => key.length)).toEqual({ x: 1, yy: 2 });
    expect(lit(["x", "y"], ["y"])).toEqual({ x: 0, y: 1 });
  });

  test.prop([between(0, 1)])("never show two texts at one place", (k) => {
    expect(Math.min(afterOther(k), afterOther(1 - k))).toBe(0);
  });
});
