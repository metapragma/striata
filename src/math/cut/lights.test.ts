import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { lightAt } from "./lights";

describe("the light at a moment", () => {
  const list = fc.array(fc.boolean(), { minLength: 1, maxLength: 6 });
  const isLit = (light: boolean): boolean => light;

  test.prop([list])(
    "is the light of the list at each whole number, also outside of it",
    (lights) => {
      for (const [i, light] of lights.entries()) {
        expect(lightAt(lights, i)(isLit)).toBe(light ? 1 : 0);
      }
      expect(lightAt(lights, -3)(isLit)).toBe(lights[0] ? 1 : 0);
      expect(lightAt(lights, 99)(isLit)).toBe(lights.at(-1) ? 1 : 0);
    },
  );

  test.prop([list, between(0, 5)])(
    "goes softly from one light to the next one",
    (lights, number) => {
      const near = [Math.floor(number), Math.ceil(number)].map((i) => lightAt(lights, i)(isLit));
      const light = lightAt(lights, number)(isLit);
      expect(light).toBeGreaterThanOrEqual(Math.min(...near) - 1e-12);
      expect(light).toBeLessThanOrEqual(Math.max(...near) + 1e-12);
      const [from = 0, to = 0] = [0, 1].map((i) => lightAt(lights, i)(isLit));
      expectClose(lightAt(lights, 0.5)(isLit) + 1, (from + to) / 2 + 1);
      expectClose(lightAt(lights, number + 1e-7)(isLit) + 1, light + 1, 1e-5);
    },
  );
});
