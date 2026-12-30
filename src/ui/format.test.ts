import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { formatLength } from "./format";

describe("the length of a scene in words", () => {
  it("has minutes and seconds only if they are not zero", () => {
    expect([0, 9, 60, 74.4, 119.7, 125].map(formatLength)).toEqual([
      "0 s",
      "9 s",
      "1 min",
      "1 min 14 s",
      "2 min",
      "2 min 5 s",
    ]);
  });

  test.prop([fc.nat({ max: 6000 })])("has the same number of seconds in it", (seconds) => {
    const [, minutes = "0", rest = "0"] =
      /^(?:(\d+) min ?)?(?:(\d+) s)?$/.exec(formatLength(seconds)) ?? [];
    expect(60 * Number(minutes) + Number(rest)).toBe(seconds);
    expect(Number(rest)).toBeLessThan(60);
  });
});
