import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { between } from "../test/arbitraries";
import { createProgressStore, parseProgress } from "./progress";
import { memoryStore } from "./storage";

describe("progress store", () => {
  test.prop([fc.string(), fc.string(), between(0, 1e6), between(0, 1e6)])(
    "gives back what was saved, for each scene separately",
    async (first, second, t1, t2) => {
      fc.pre(first !== second);
      const store = createProgressStore(memoryStore());
      expect(await store.load(first)).toBeNull();
      await store.save(first, { t: t1 });
      await store.save(second, { t: t2 });
      expect(await store.load(first)).toEqual({ t: t1 });
      expect(await store.load(second)).toEqual({ t: t2 });
    },
  );

  it('reads damaged or old data as "no progress"', () => {
    for (const text of ["", "not json", "null", "7", "[]", "{}", '{"t":"3"}', '{"t":-1}']) {
      expect(parseProgress(text)).toBeNull();
    }
    expect(parseProgress('{"t":1e999}')).toBeNull();
    expect(parseProgress('{"t":3.5,"extra":true}')).toEqual({ t: 3.5 });
  });

  test.prop([fc.oneof(fc.string(), fc.json())])("never throws on any saved text", (text) => {
    const progress = parseProgress(text);
    expect(progress === null || (Number.isFinite(progress.t) && progress.t >= 0)).toBe(true);
  });
});
