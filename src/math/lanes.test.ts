import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose } from "../test/approx";
import { between } from "../test/arbitraries";
import { lettersOf } from "../test/picture";
import { edgesOf, type Surface, wordsOf } from "./drawing";
import {
  bandBehind,
  bandOf,
  barAt,
  countAt,
  EMPTY,
  fallOf,
  inLayers,
  nextOf,
  notesAt,
  numberAt,
  rowAt,
  xOf,
} from "./lanes";

const form = fc.record({ left: between(-80, 0), step: between(1, 8) });
const number = fc.integer({ min: 1, max: 24 });
const sidesOf = ({ outline }: Surface<string>) => {
  const [xs, ys] = [outline.map(([x]) => x), outline.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};

describe("a line of numbers", () => {
  test.prop([form, number, number])("has a larger number more to the right", (f, a, b) => {
    expect(Math.sign(xOf(f, a) - xOf(f, b))).toBe(Math.sign(a - b));
    expectClose(xOf(f, a) - xOf(f, b), (a - b) * f.step, 1e-9);
  });

  test.prop([form, number, between(-40, 40), between(2, 8)])(
    "has each row in the middle of its place, with a gap to the next one",
    (f, n, y, height) => {
      const row = sidesOf(rowAt("row", f, n, y, height, "row"));
      const next = sidesOf(rowAt("next", f, n + 1, y, height, "row"));
      expectClose((row.left + row.right) / 2, xOf(f, n), 1e-9);
      expectClose((row.top + row.bottom) / 2, y, 1e-9);
      expectClose(row.bottom - row.top, height, 1e-9);
      expect(next.left).toBeGreaterThan(row.right);
      // The first row does not start before the left end of the line.
      expect(sidesOf(rowAt("first", f, 1, y, height, "row")).left).toBeGreaterThan(f.left);
      const [[left], [right]] = lettersOf(numberAt("number", f, n, y, 2, "text"));
      expectClose((left + right) / 2, xOf(f, n), 0.01);
    },
  );

  test.prop([form, number, number, between(-40, 40)])(
    "has a bar from the middle of the first row to the middle of the last one",
    (f, a, b, y) => {
      const [from, to] = [Math.min(a, b), Math.max(a, b) + 1];
      const bar = sidesOf(barAt("bar", f, [from, to], y, 5, "row"));
      expectClose(bar.left, xOf(f, from), 1e-9);
      expectClose(bar.right, xOf(f, to), 1e-9);
      expectClose((bar.top + bar.bottom) / 2, y, 1e-9);
      // It is thinner than a row, so the rows are still to be seen.
      expect(bar.bottom - bar.top).toBeLessThan(2.5);
    },
  );
});

describe("the band, the count and the notes", () => {
  test.prop([form, number, between(-40, 40), between(1, 60)])(
    "have the band around the place of one number, and only a little wider",
    (f, n, top, height) => {
      const band = sidesOf(bandBehind(f, n, [top, top + height], "empty", 1));
      const row = sidesOf(rowAt("row", f, n, top, 5, "row"));
      expect(band.left).toBeLessThan(row.left);
      expect(band.right).toBeGreaterThan(row.right);
      expect(band.right - band.left).toBeLessThan(f.step + 1);
      expectClose(band.top, top, 1e-9);
      expectClose(band.bottom, top + height, 1e-9);
    },
  );

  test.prop([fc.nat(5000), between(4, 9)])(
    "have the words after the large number, and not on it",
    (n, large) => {
      const at = [-38, 40] as const;
      const [first, words] = countAt(
        "count",
        at,
        [n, "pages read"],
        { large, small: 3 },
        { large: "text", small: "text" },
        1,
      );
      if (first === undefined || words === undefined) {
        throw new Error("A part is missing.");
      }
      expect([wordsOf(first), wordsOf(words)]).toEqual([`${n}`, "pages read"]);
      const [, end] = edgesOf(first);
      const [start] = edgesOf(words);
      expect(start).toBeGreaterThan(end);
      expect(start - end).toBeLessThan(3);
    },
  );

  test.prop([between(0, 1)])("have only one note at a time", (k) => {
    const notes = [
      ["a", "One.", 1 - k],
      ["b", "Two.", k],
    ] as const;
    const there = notesAt(notes, [-38, 48], 3, "text").filter(({ strength }) => strength > 0);
    expect(there.length).toBeLessThanOrEqual(1);
    if (k === 0 || k === 1) {
      expect(there.map(wordsOf)).toEqual([k === 0 ? "One." : "Two."]);
    }
  });
});

describe("the layers", () => {
  const partsOf = (k: number, strength: number) =>
    inLayers(
      "row",
      (key, tone, look) => rowAt(key, { left: 0, step: 5 }, 1, 0, 5, tone, look),
      { tone: "row", light: 0, strength },
      [{ name: "out", tone: "out", k }],
    );

  test.prop([between(0, 1), between(0, 1)])("always show the part", (k, strength) => {
    // What is behind the two layers shines through this much.
    const through = partsOf(k, strength).reduce(
      (product, part) => product * (1 - part.strength),
      1,
    );
    expect(1 - through).toBeGreaterThan(strength * 0.95 - 1e-9);
  });

  it("have only the upper one at the end", () => {
    expect(partsOf(0, 1).map(({ strength }) => strength)).toEqual([1, 0]);
    expect(partsOf(1, 1).map(({ strength }) => strength)).toEqual([0, 1]);
    expect(partsOf(1, 1).map(({ key, tone }) => [key, tone])).toEqual([
      ["row", "row"],
      ["row out", "out"],
    ]);
  });
});

describe("the time of a merge", () => {
  test.prop([fc.nat(24), fc.nat(23)])("has whole rows at whole numbers", (out, i) => {
    expect(fallOf(out, i)).toBe(out > i ? 1 : 0);
    expect(nextOf(out, i)).toBe(out > i ? 1 : 0);
    expect(bandOf(out)).toBe(Math.max(1, out));
  });

  test.prop([between(0, 24), fc.nat(22)])(
    "moves one row at a time, from the first one",
    (out, i) => {
      // The next row starts only after this one is down, and after the row behind it has come.
      if (fallOf(out, i + 1) > 0) {
        expect(fallOf(out, i)).toBe(1);
        expect(nextOf(out, i)).toBe(1);
      }
      if (nextOf(out, i) > 0) {
        expect(fallOf(out, i)).toBe(1);
      }
      // The band is there before the row falls far.
      if (fallOf(out, i) > 0.1) {
        expect(bandOf(out)).toBeGreaterThan(i + 0.9);
      }
    },
  );

  it("has a moment with an empty place", () => {
    expect([fallOf(EMPTY, 0), nextOf(EMPTY, 0)]).toEqual([1, 0]);
  });
});
