import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose } from "../test/approx";
import { between, real } from "../test/arbitraries";
import { afterOther, filmFrom, filmOf, filmWith, forAll, lit } from "./film";

const shot = fc.record({ size: real(50), inner: fc.record({ light: real(1) }) });
const shots = fc.array(shot, { minLength: 2, maxLength: 6 });
const named = <T>(all: readonly T[]) => all.map((one, i) => [`shot ${i}`, one] as const);

describe("a film", () => {
  test.prop([shots])("shows each shot at its own number", (all) => {
    const film = filmOf(named(all));
    for (const [i, one] of all.entries()) {
      expect(film.numberOf(`shot ${i}`)).toBe(i);
      expect(film.at(i)).toEqual(one);
    }
    expect(film.names).toEqual(all.map((_, i) => `shot ${i}`));
  });

  test.prop([shots, between(0, 1)])("goes from one shot to the next one, softly", (all, k) => {
    const film = filmOf(named(all));
    const [a, b] = all;
    if (a === undefined || b === undefined) {
      return;
    }
    const soft = k ** 3 * (k * (6 * k - 15) + 10);
    expectClose(film.at(k).size + 100, a.size + soft * (b.size - a.size) + 100);
    expectClose(
      film.at(k).inner.light + 100,
      a.inner.light + soft * (b.inner.light - a.inner.light) + 100,
    );
  });

  test.prop([shots, between(0, 1)])("can have its own way between two shots", (all, k) => {
    const way = (before: { size: number }, after: { size: number }, part: number) => ({
      size: part < 0.5 ? before.size : after.size,
    });
    const sizes = all.map(({ size }) => ({ size }));
    expect(filmOf(named(sizes), way).at(k)).toEqual(sizes[k < 0.5 ? 0 : 1]);
  });

  test.prop([shots, between(0, 1)])("can go from shot to shot in another way", (all, k) => {
    const film = filmWith(named(all), (before, after, way) => ({ before, after, way }));
    expect(film.at(0)).toEqual({ before: all[0], after: all[0], way: 0 });
    fc.pre(k > 0 && k < 1);
    expect(film.at(k)).toEqual({ before: all[0], after: all[1], way: k });
  });

  test.prop([shots, between(0, 100)])("stays at its first and its last shot", (all, more) => {
    const film = filmOf(named(all));
    expect(film.at(-more)).toEqual(all[0]);
    expect(film.at(all.length - 1 + more)).toEqual(all.at(-1));
  });

  it("does not take two shots with one name, and says when a name is not there", () => {
    const one = ["a", { x: 1 }] as const;
    expect(() => filmOf([one, one])).toThrow('more than one shot "a"');
    expect(() => filmOf([one]).numberOf("b")).toThrow('no shot "b"');
    expect(() => filmOf([]).at(0)).toThrow("no shots");
  });
});

describe("a film of changes", () => {
  const start = { x: 0, y: 0, note: 0 };
  const change = fc.record(
    { x: fc.nat(9), y: fc.nat(9), note: fc.integer({ min: 1, max: 9 }) },
    { requiredKeys: [] },
  );

  test.prop([fc.array(change, { minLength: 1, maxLength: 8 })])(
    "keeps each change until the next one, but not the parts that start again",
    (all) => {
      const film = filmFrom(
        start,
        { note: 0 },
        all.map((own, i) => [`${i}`, own] as const),
      );
      for (const i of all.keys()) {
        // The last change of a part up to this shot, or its start.
        const last = (part: "x" | "y") =>
          all.slice(0, i + 1).findLast((own) => own[part] !== undefined)?.[part] ?? 0;
        expect(film.at(i)).toEqual({ x: last("x"), y: last("y"), note: all[i]?.note ?? 0 });
      }
    },
  );
});

describe("the small helpers for a shot", () => {
  it("give one number for each key", () => {
    expect(forAll(["x", "yy"], (key) => key.length)).toEqual({ x: 1, yy: 2 });
    expect(lit(["x", "y"], ["y"])).toEqual({ x: 0, y: 1 });
  });

  test.prop([between(0, 1)])("never show two texts at one place", (k) => {
    expect(Math.min(afterOther(k), afterOther(1 - k))).toBe(0);
    expect(afterOther(1)).toBe(1);
  });
});
