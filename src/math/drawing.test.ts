import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose, expectCloseVector } from "../test/approx";
import { between as from, real } from "../test/arbitraries";
import { lettersOf } from "../test/picture";
import {
  alongWay,
  between,
  edgesOf,
  flush,
  inkOn,
  LABEL_STYLES,
  type Label,
  type LabelStyle,
  label,
  lineBelow,
  onBaseline,
  type Place,
  shifted,
  textAt,
  typeset,
  visible,
  wordsOf,
  written,
} from "./drawing";
import { letterOf } from "./letters";

const place: fc.Arbitrary<Place> = fc.tuple(real(80), real(45));
const share = fc.oneof(fc.constantFrom(0, 1), from(0, 1));

function lengthOf(points: readonly Place[]): number {
  return points.slice(1).reduce((sum, [x, y], i) => {
    const [x0, y0] = points[i] ?? [x, y];
    return sum + Math.hypot(x - x0, y - y0);
  }, 0);
}

describe("places", () => {
  test.prop([place, place, share])(
    "a place between two places divides their distance",
    (a, b, k) => {
      const c = between(a, b, k);
      expectClose(lengthOf([a, c]) + 1, k * lengthOf([a, b]) + 1);
      expectClose(lengthOf([c, b]) + 1, (1 - k) * lengthOf([a, b]) + 1);
    },
  );

  test.prop([place, real(50), real(50)])(
    "a shift to the right and down adds to x and y",
    (a, dx, dy) => {
      const [x, y] = shifted(a, dx, dy);
      expectCloseVector([x - a[0], y - a[1]], [dx, dy], 1e-6);
    },
  );
});

describe("a text", () => {
  it("has one color, or parts with their own colors", () => {
    expect(label("a", [1, 2], "x", "red", "note")).toEqual({
      key: "a",
      at: [1, 2],
      anchor: "middle",
      parts: [{ text: "x", tone: "red" }],
      style: "note",
      size: LABEL_STYLES.note.size,
      lean: [],
      strength: 1,
      strong: false,
    });
    const parts = [
      { text: "x", tone: "red" },
      { text: "y", tone: "blue" },
    ];
    expect(label("a", [1, 2], parts, "red", "note", { strength: 0.5 })).toMatchObject({
      parts,
      strength: 0.5,
    });
  });

  it("has its own size if one is given", () => {
    expect(label("a", [1, 2], "x", "red", "note", { size: 9 }).size).toBe(9);
  });

  const styles = Object.keys(LABEL_STYLES) as LabelStyle[];
  test.prop([place, fc.constantFrom(...styles), from(1, 50), from(0.1, 1)])(
    "on its baseline is above its place, and the distance grows with its size",
    (at, style, size, k) => {
      const lift = (own: number): Place => {
        const [x, y] = onBaseline(label("a", at, "x", "red", style, { size: own })).at;
        return [x - at[0], at[1] - y];
      };
      // The middle of a text is between its baseline and the top of its large letters.
      expect(lift(size)[0]).toBe(0);
      expect(lift(size)[1]).toBeGreaterThan(0.2 * size);
      expect(lift(size)[1]).toBeLessThan(0.4 * size);
      expectClose(lift(k * size)[1] + 1, k * lift(size)[1] + 1, 1e-6);
    },
  );

  it("has the words of all its parts", () => {
    const parts = [
      { text: "flies.", tone: "red" },
      { text: "id", tone: "blue" },
    ];
    expect(wordsOf(label("a", [0, 0], parts, "red", "note"))).toBe("flies.id");
  });

  const words = fc.constantFrom("Ada", "10", "6", "flies.id", "5200", "Look up 10.");
  const anchors = fc.constantFrom("start" as const, "middle" as const, "end" as const);
  const texts: fc.Arbitrary<Label<string>> = fc
    .tuple(place, words, fc.constantFrom(...styles), anchors, from(1, 50))
    .map(([at, word, style, anchor, size]) => label("a", at, word, "red", style, { anchor, size }));

  test.prop([texts, place, from(0.1, 1)])(
    "has edges that move with its place and grow with its size",
    (text, at, k) => {
      const now = edgesOf(text).map((x) => x - text.at[0]);
      const then = edgesOf({ ...text, at, size: k * text.size }).map((x) => x - at[0]);
      expect(now[1]).toBeGreaterThan(now[0] ?? 0);
      expectCloseVector(
        then.map((x) => x + 1000),
        now.map((x) => k * x + 1000),
      );
    },
  );

  test.prop([texts])("starts and ends at its letters, not at the space beside them", (text) => {
    const { at, style, size } = text;
    const { font, spacing } = LABEL_STYLES[style];
    const edges = (word: string) =>
      edgesOf(label("a", at, word, "red", style, { anchor: "start", size })).map(
        (x) => (x - at[0]) / size + 10,
      );
    const [one, zero] = [letterOf(font, "1"), letterOf(font, "0")];
    expectCloseVector(edges("1"), [10 + one.left, 10 + one.width - one.right]);
    // Between two letters there is also the space of the style.
    const end = one.width + spacing + zero.width - zero.right;
    expectCloseVector(edges("10"), [10 + one.left, 10 + end]);
  });

  test.prop([texts])("typeset has the edge of its letters at its place", (text) => {
    const { at, anchor, parts, style, size } = text;
    const [left, right] = edgesOf(
      typeset("a", at, parts[0]?.text ?? "", "red", style, { anchor, size }),
    );
    const edge = { start: left, middle: (left + right) / 2, end: right }[anchor];
    expectClose(edge + 1000, at[0] + 1000);
  });

  test.prop([texts])("typeset is a label, moved only by `flush` and `onBaseline`", (text) => {
    const { key, at, parts, style, anchor, size } = text;
    const [x] = flush(text).at;
    const [, y] = onBaseline(text).at;
    expect(typeset(key, at, parts[0]?.text ?? "", "red", style, { anchor, size })).toEqual({
      ...text,
      at: [x, y],
    });
    expect(flush(text).at[1]).toBe(at[1]);
  });

  test.prop([texts, real(1), real(30)])(
    "on a straight way leans as the way, and starts on it",
    (text, slope, height) => {
      const { lean, ...rest } = alongWay(text, (x) => height + slope * x);
      expect(lean).toHaveLength(wordsOf(text).length);
      for (const own of lean) {
        expectClose(own + 100, slope + 100, 1e-6);
      }
      expect({ ...rest, at: text.at }).toEqual({ ...text, lean: undefined });
      expect(rest.at[0]).toBe(text.at[0]);
      // The way at the place of a text with its start there is the way at the start of the letters.
      if (text.anchor === "start") {
        expectClose(rest.at[1] + 1000, text.at[1] + height + slope * text.at[0] + 1000);
      }
    },
  );

  test.prop([texts, from(5, 40), real(30)])(
    "on a bent way has the start of each letter on the way",
    (text, length, rise) => {
      const way = (x: number): number => rise * Math.tanh(x / length);
      const all = wordsOf(text);
      const start: Label<string> = { ...text, anchor: "start" };
      const { at, lean } = alongWay(start, way);
      // With one more letter "l" at the end, its left edge minus its empty space is the end of a text.
      const edge = (word: string): number =>
        edgesOf({ ...start, parts: [{ text: `${word}l`, tone: "red" }] })[1];
      const x = (i: number): number => start.at[0] + edge(all.slice(0, i)) - edge("");
      let y = at[1];
      lean.forEach((own, i) => {
        y += own * (x(i + 1) - x(i));
        expectClose(y + 1000, text.at[1] + way(x(i + 1)) + 1000, 1e-6);
      });
    },
  );

  test.prop([texts])("has a line below its letters that is as long as they are", (text) => {
    const { key, points } = lineBelow(text, "red", 1);
    expect(key).toBe(`mark ${text.key}`);
    expect(points.map(([x]) => x)).toEqual([...edgesOf(text)]);
    const lower = lettersOf(text)[1][1];
    for (const [, y] of points) {
      expect(y).toBeGreaterThan(lower);
      expect(y).toBeLessThan(lower + 0.4 * text.size);
    }
  });

  test.prop([place, from(1, 12), fc.constantFrom("start", "middle", "end"), real(60)])(
    "stands on its place in a form, and in a row it goes down with the row",
    ([x, y], size, anchor, down) => {
      const own = textAt(x, y, size, anchor, "note");
      const text = written("a", own, "Oslo", "red", 0.5, down);
      expect(text).toEqual(
        typeset("a", [x, y + down], "Oslo", "red", "note", { anchor, size, strength: 0.5 }),
      );
      const [left, right] = edgesOf(text);
      expectClose({ start: left, middle: (left + right) / 2, end: right }[anchor] + 1000, x + 1000);
      const first = written("a", own, "Oslo", "red", 0.5);
      expect(first).toEqual(written("a", own, "Oslo", "red", 0.5, 0));
      expectClose(text.at[1] - first.at[1] + 1000, down + 1000);
    },
  );

  it("is dark on a bright surface, and light on a quiet one", () => {
    expect([0, 0.4, 0.6, 1].map(inkOn)).toEqual(["text", "text", "dark", "dark"]);
  });
});

describe("the parts that show", () => {
  test.prop([fc.array(share)])("have a strength, and stay in order", (strengths) => {
    const parts = strengths.map((strength, i) => ({ i, strength }));
    const shown = visible(parts);
    expect(shown.every(({ strength }) => strength > 0)).toBe(true);
    expect(parts.filter((part) => !shown.includes(part)).every((p) => p.strength === 0)).toBe(true);
    expect(shown.map(({ i }) => i)).toEqual(shown.map(({ i }) => i).sort((a, b) => a - b));
  });
});
