import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose } from "../test/approx";
import { between } from "../test/arbitraries";
import { boxOf } from "../test/picture";
import { type Drawing, edgesOf, wordsOf } from "./drawing";
import {
  arcOf,
  areaOf,
  clockAt,
  inMiddle,
  notesOf,
  type PillForm,
  piece,
  pillsOf,
  wordsOfWork,
} from "./parts";

type Tone = "on" | "off" | "beside";
const words = fc.array(fc.constantFrom("Ada", "Ben waits", "80", "New replaces old"), {
  minLength: 1,
  maxLength: 4,
});
const form: fc.Arbitrary<PillForm> = fc.record({
  at: fc.tuple(between(-80, 0), between(-40, 40)),
  height: between(4, 10),
  room: between(1, 6),
  gap: between(0.5, 4),
  size: between(3, 8),
});
const TONES = { on: "on", off: "off" } as const;

describe("a jump", () => {
  const jump = fc.record({ x: between(-80, 0), long: between(0.1, 80), high: between(1, 12) });

  test.prop([jump, between(0, 1)])(
    "goes over the row from one place to the other, and a short one is lower",
    ({ x, long, high }, done) => {
      const [first, last] = [arcOf([x, 5], x + long, high, 1), arcOf([x, 5], x + long, high, done)];
      expectClose(first.at(-1)?.[0] ?? 0, x + long);
      expectClose(first.at(-1)?.[1] ?? 0, 5);
      const top = Math.min(...first.map(([, y]) => y));
      expectClose(5 - top, Math.min(high, 0.75 * long), 1e-9);
      // A part of a jump lies on the whole jump, on the upper half of an ellipse. It only ends before.
      expect(last[0]).toEqual([x, 5]);
      for (const [across, y] of last) {
        const [side, up] = [(across - x) / (long / 2) - 1, (5 - y) / (5 - top)];
        expectClose(side ** 2 + up ** 2, 1, 1e-9);
        expect(up).toBeGreaterThanOrEqual(-1e-9);
      }
      const ends = last.map(([end]) => end);
      expect(ends).toEqual([...ends].sort((a, b) => a - b));
      expectClose(ends.at(-1) ?? 0, x + (long * (1 - Math.cos(Math.PI * done))) / 2);
    },
  );
});

describe("a piece of a row", () => {
  test.prop([between(-50, 0), between(1, 50), between(-40, 40), between(4, 12)])(
    "goes from its left end to its right end, around its middle",
    (left, width, y, height) => {
      const picture: Drawing<Tone> = {
        boxes: [],
        surfaces: [
          {
            key: "a",
            outline: piece(left, left + width, y, height, 1),
            tone: "on",
            light: 1,
            strength: 1,
          },
        ],
        lines: [],
        dots: [],
        labels: [],
        areas: [],
      };
      const box = boxOf(picture, "a");
      expect(box.left).toBeCloseTo(left, 6);
      expect(box.right).toBeCloseTo(left + width, 6);
      expect(box.top).toBeCloseTo(y - height / 2, 6);
      expect(box.bottom).toBeCloseTo(y + height / 2, 6);
    },
  );
});

describe("the words of a piece of work", () => {
  test.prop([between(0.1, 40), between(3, 6)])(
    "are in the piece, or beside it, and never at two places in full",
    (width, size) => {
      const [inside, beside] = wordsOfWork<Tone>("a", "Ada", [0, width], 0, size, {
        inside: "on",
        beside: "beside",
      });
      if (inside === undefined || beside === undefined) {
        throw new Error("Two texts are necessary.");
      }
      const [first, last] = edgesOf(inside);
      if ((inside.strength ?? 1) > 0) {
        expect(first).toBeGreaterThanOrEqual(0);
        expect(last).toBeLessThanOrEqual(width);
      }
      expect(edgesOf(beside)[0]).toBeGreaterThan(width);
      expect(Math.min(inside.strength ?? 1, beside.strength ?? 1)).toBeLessThan(0.5);
      expect(Math.max(inside.strength ?? 1, beside.strength ?? 1)).toBeGreaterThan(0);
    },
  );

  it("are not beside the piece if this place has no color", () => {
    const tones = { inside: "on", beside: null } as const;
    expect(wordsOfWork<Tone>("a", "Ada", [0, 1], 0, 4, tones)).toHaveLength(1);
  });
});

describe("words in pills", () => {
  test.prop([form, words, fc.nat(3)])(
    "stand side by side, each one in its pill",
    (place, texts, chosen) => {
      const pills = pillsOf<Tone>(place, "a", texts, 1, TONES, (i) => i === chosen);
      let end = place.at[0] - place.gap;
      for (const { i, text, outline, on, words: said } of pills) {
        const x = outline.map(([one]) => one);
        const [left, right] = edgesOf(text);
        expect(Math.min(...x)).toBeCloseTo(end + place.gap, 6);
        expect(left - Math.min(...x)).toBeCloseTo(place.room, 6);
        expect(Math.max(...x) - right).toBeCloseTo(place.room, 6);
        expect(said).toBe(texts[i]);
        expect(on).toBe(i === chosen);
        expect(text.parts[0]?.tone).toBe(on ? "on" : "off");
        end = Math.max(...x);
      }
    },
  );

  test.prop([form, words])("take a click on their whole surface", (place, texts) => {
    for (const pill of pillsOf<Tone>(place, "a", texts, 1, TONES)) {
      const area = areaOf(pill, { a: pill.i });
      expect(area.corners).toEqual(pill.outline);
      expect([area.label, area.set, area.tabStop]).toEqual([pill.words, { a: pill.i }, true]);
      expect("pressed" in area).toBe(false);
      expect(areaOf(pill, {}, true).pressed).toBe(true);
    }
  });
});

describe("the short texts", () => {
  const notes = { a: ["One line."], b: ["The first line", "and the second one."] };
  const at = [-80, 40] as const;

  it("stand on one line, or each line has its own place", () => {
    const saidIn = (line: number | null) =>
      notesOf<Tone>({ at, size: 3, line }, notes, { a: 1, b: 1 }, "on").map(
        (text) => [wordsOf(text), text.at[1]] as const,
      );
    const [one, both] = saidIn(null);
    expect(saidIn(null)).toHaveLength(2);
    expect(both?.[0]).toBe("The first line and the second one.");
    expect(both?.[1]).toBe(one?.[1]);
    const [, first, second] = saidIn(5);
    expect([first?.[0], second?.[0]]).toEqual(notes.b);
    expectClose(Number(second?.[1]), Number(first?.[1]) + 5);
  });

  test.prop([between(0, 1)])("never show at the same time", (k) => {
    const texts = notesOf<Tone>({ at, size: 3, line: null }, notes, { a: k, b: 1 - k }, "on");
    expect(texts.filter(({ strength }) => strength > 0).length).toBeLessThanOrEqual(1);
  });
});

describe("the small helpers", () => {
  it("say a time as on a clock", () => {
    expect(clockAt(2)).toBe("9:02");
  });

  test.prop([between(3, 9)])("put the baseline of a text below its middle", (size) => {
    const [, y] = inMiddle<Tone>("a", [0, 10], "80", "on", size).at;
    expect(y).toBeGreaterThan(10);
    expect(y).toBeLessThan(10 + size / 2);
  });
});
