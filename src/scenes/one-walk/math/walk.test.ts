import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { FIRST_ORDER, IDS } from "./tables";
import { casesOf, type Pair, pairsOf, RULE_IDS, type RuleId, SET_IDS, walk, writes } from "./walk";

/** Sorted lists with few different ids, so that many of them are equal. */
const ids = fc
  .array(fc.integer({ min: 1, max: 7 }), { maxLength: 9 })
  .map((list) => list.toSorted((a, b) => a - b));
const once = ids.map((list) => [...new Set(list)]);
const ordered = (pairs: readonly Pair[]): string[] => pairs.map(String).toSorted();
const found = (left: readonly number[], right: readonly number[], rule: RuleId): string[] =>
  ordered(walk(left, right, rule).pairs);

describe("a walk through two sorted lists", () => {
  test.prop([ids, ids])("finds each pair one time, if it keeps the group", (left, right) => {
    expect(found(left, right, "keep")).toEqual(ordered(pairsOf(left, right)));
  });

  test.prop([ids, ids, fc.constantFrom(...RULE_IDS)])(
    "never goes back, and stops at most one time at each row",
    (left, right, rule) => {
      const { stops } = walk(left, right, rule);
      expect(stops.length).toBeLessThanOrEqual(Math.max(0, left.length + right.length - 1));
      stops.slice(1).forEach(({ at: [i, j] }, n) => {
        const [before, over] = stops[n]?.at ?? [0, 0];
        expect(i).toBeGreaterThanOrEqual(before);
        expect(j).toBeGreaterThanOrEqual(over);
        expect(i + j).toBeGreaterThan(before + over);
      });
    },
  );

  test.prop([ids, ids, fc.constantFrom(...RULE_IDS)])(
    "leaves a row only if it can match nothing later",
    (left, right, rule) => {
      for (const {
        at: [i, j],
        sign,
      } of walk(left, right, rule).stops) {
        if (sign === "<") {
          expect(right.slice(j)).not.toContain(left[i]);
        } else if (sign === ">") {
          expect(left.slice(i)).not.toContain(right[j]);
        } else {
          expect(left[i]).toBe(right[j]);
        }
      }
    },
  );

  test.prop([once, ids])("needs no group if the ids of one side do not repeat", (single, many) => {
    const [a, b] = [ordered(pairsOf(single, many)), ordered(pairsOf(many, single))];
    expect(found(single, many, "right")).toEqual(a);
    expect(found(many, single, "left")).toEqual(b);
  });

  test.prop([ids, ids])(
    "loses pairs with another rule, if ids of the side that waits repeat",
    (left, right) => {
      const all = pairsOf(left, right).length;
      const lost = (rule: RuleId): boolean => found(left, right, rule).length < all;
      const repeats = (list: readonly number[], other: readonly number[]): boolean =>
        list.some((id, i) => list[i - 1] === id && other.includes(id));
      const [atLeft, atRight] = [repeats(left, right), repeats(right, left)];
      expect([lost("right"), lost("left"), lost("both")]).toEqual([
        atLeft,
        atRight,
        atLeft || atRight,
      ]);
    },
  );
});

describe("the three operators", () => {
  test.prop([once, once])("write what the sets say", (left, right) => {
    const written = SET_IDS.map((set) =>
      casesOf(left, right)
        .filter(({ is }) => writes(set, is))
        .map(({ id }) => id),
    );
    const [a, b] = [new Set(left), new Set(right)];
    const every = [1, 2, 3, 4, 5, 6, 7];
    expect(written).toEqual([
      every.filter((id) => a.has(id) || b.has(id)),
      every.filter((id) => a.has(id) && b.has(id)),
      every.filter((id) => a.has(id) && !b.has(id)),
    ]);
  });
});

describe("the tables of the scene", () => {
  const { left, right } = IDS;
  it("show what goes wrong with each other rule", () => {
    expect(RULE_IDS.map((rule) => walk(left, right, rule).pairs.length)).toEqual([5, 4, 4, 7]);
  });

  it("have an id only at the left, an id only at the right, and an id with two rows on both sides", () => {
    const cases = casesOf([...new Set(left)], [...new Set(right)]);
    expect(new Set(cases.map(({ is }) => is)).size).toBe(3);
    expect([left, right].map((ids_) => ids_.filter((id) => id === 50).length)).toEqual([2, 2]);
  });

  it("are not sorted at the start, and have the same rows", () => {
    for (const side of ["left", "right"] as const) {
      const start = FIRST_ORDER[side].map((row) => IDS[side][row] ?? 0);
      expect(start).not.toEqual(IDS[side]);
      expect(start.toSorted((a, b) => a - b)).toEqual(IDS[side]);
    }
  });
});
