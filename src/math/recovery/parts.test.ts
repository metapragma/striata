import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { edgesOf, wordsOf } from "../drawing";
import { blend, type LineForm, logLine, numberNow, onArc, type PageForm, pageCard } from "./parts";

const BRIGHT = { light: 1, strength: 1 } as const;
const PAGE: PageForm = {
  width: 20,
  height: 18,
  nameSize: 3,
  nameUp: 5,
  numberDown: 2,
  numberSize: 8,
};
const LINE: LineForm = { width: 60, height: 11, nameSize: 3, size: 6, pad: 4 };

describe("a number that changes", () => {
  test.prop([fc.double({ min: 0, max: 1, noNaN: true })])(
    "shows one of the two numbers, and nothing in the middle of the change",
    (k) => {
      const [number, strength] = numberNow({ from: 60, to: 80, k });
      expect(number).toBe(k < 0.5 ? 60 : 80);
      if (k > 0.45 && k < 0.55) {
        expect(strength).toBe(0);
      }
      const [same, still] = numberNow({ from: 60, to: 60, k });
      expect([same, still]).toEqual([60, 1]);
    },
  );

  it("is complete at both ends", () => {
    expect(numberNow({ from: 60, to: 80, k: 0 })).toEqual([60, 1]);
    expect(numberNow({ from: 60, to: 80, k: 1 })).toEqual([80, 1]);
    expect(numberNow(70)).toEqual([70, 1]);
  });

  it("stands on a page", () => {
    const wordsAt = (k: number) =>
      pageCard("page", [0, 0], PAGE, "shop", { from: 60, to: 80, k }, BRIGHT).labels.map(wordsOf);
    expect(wordsAt(0)).toEqual(["shop", "60"]);
    expect(wordsAt(1)).toEqual(["shop", "80"]);
  });
});

describe("a line of the log", () => {
  it("has its name at the left and its words at the right", () => {
    const [name, words] = logLine(
      "a",
      [10, 0],
      LINE,
      { name: "shop", words: "was 60" },
      BRIGHT,
    ).labels;
    if (name === undefined || words === undefined) {
      throw new Error("The line needs a name and words.");
    }
    expect(edgesOf(name)[0]).toBeCloseTo(10 - 30 + 4);
    expect(edgesOf(words)[1]).toBeCloseTo(10 + 30 - 4);
  });

  it("has its words in the middle if it has no name", () => {
    const { labels } = logLine("a", [10, 0], LINE, { name: "", words: "Ada is done" }, BRIGHT);
    expect(labels).toHaveLength(1);
    const [left, right] = labels[0] === undefined ? [0, 0] : edgesOf(labels[0]);
    expect((left + right) / 2).toBeCloseTo(10);
  });
});

it("a number on its way starts and ends at its places, and goes over them", () => {
  expect(onArc([0, 10], [20, 30], 6, 0)).toEqual([0, 10]);
  expect(onArc([0, 10], [20, 30], 6, 1)).toEqual([20, 30]);
  expect(onArc([0, 10], [20, 30], 6, 0.5)).toEqual([10, 14]);
});

it("a color between two meanings has no mix at its ends", () => {
  expect(blend("text", "muted", 0)).toBe("text");
  expect(blend("text", "muted", 1)).toBe("muted");
  expect(blend("text", "muted", 0.25)).toEqual({ from: "text", to: "muted", k: 0.25 });
});
