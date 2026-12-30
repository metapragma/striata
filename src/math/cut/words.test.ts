import { test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { between } from "../../test/arbitraries";
import { turn } from "./words";

describe("a word that changes", () => {
  it("is the first word at the start and the second word at the end", () => {
    expect(turn("Lima", "Oslo", 0)).toEqual({ text: "Lima", strength: 1 });
    expect(turn("Lima", "Oslo", 1)).toEqual({ text: "Oslo", strength: 1 });
  });

  test.prop([between(0, 1), between(0, 0.02)])(
    "never jumps from one word to the other",
    (k, step) => {
      const [a, b] = [turn("Lima", "Oslo", k), turn("Lima", "Oslo", Math.min(1, k + step))];
      expect(a.text === b.text || Math.max(a.strength, b.strength) < 0.02).toBe(true);
    },
  );

  test.prop([between(0, 1)])("stays if the two words are the same", (k) => {
    expect(turn("Oslo", "Oslo", k)).toEqual({ text: "Oslo", strength: 1 });
  });
});
