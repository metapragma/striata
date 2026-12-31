import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { between } from "../test/arbitraries";
import { createProgressStore, parseProgress } from "./progress";
import { memoryStore } from "./storage";

describe("progress store", () => {
  const progress = fc.record({ t: between(0, 1e6), seen: fc.boolean() });

  test.prop([fc.string(), fc.string(), progress, progress])(
    "gives back what was saved, for each scene separately, and the scene that was last",
    async (first, second, one, two) => {
      fc.pre(first !== second);
      const store = createProgressStore(memoryStore());
      expect(await store.load(first)).toBeNull();
      expect(await store.last()).toBeNull();
      await store.save(first, one);
      await store.save(second, two);
      expect(await store.load(first)).toEqual(one);
      expect(await store.load(second)).toEqual(two);
      expect(await store.last()).toBe(second);
      await store.save(first, two);
      expect(await store.last()).toBe(first);
    },
  );

  it('reads damaged or old data as "no progress"', () => {
    for (const text of ["", "not json", "null", "7", "[]", "{}", '{"t":"3"}', '{"t":-1}']) {
      expect(parseProgress(text)).toBeNull();
    }
    expect(parseProgress('{"t":1e999}')).toBeNull();
    expect(parseProgress('{"t":3.5,"extra":true}')).toEqual({ t: 3.5, seen: false });
    expect(parseProgress('{"t":3.5,"seen":"yes"}')).toEqual({ t: 3.5, seen: false });
  });

  test.prop([fc.oneof(fc.string(), fc.json())])("never throws on any saved text", (text) => {
    const progress = parseProgress(text);
    expect(progress === null || (Number.isFinite(progress.t) && progress.t >= 0)).toBe(true);
  });
});
