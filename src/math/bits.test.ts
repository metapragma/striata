import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { hasBit } from "./bits";

describe("a set as one number", () => {
  test.prop([fc.uniqueArray(fc.integer({ min: 0, max: 40 }))])(
    "has the things that are in it",
    (things) => {
      const set = things.reduce((sum, thing) => sum + 2 ** thing, 0);
      for (let thing = 0; thing <= 41; thing += 1) {
        expect(hasBit(set, 2 ** thing)).toBe(things.includes(thing));
      }
    },
  );
});
