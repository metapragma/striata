import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose } from "../test/approx";
import { between } from "../test/arbitraries";
import { boxOf } from "../test/picture";
import { type Drawing, edgesOf, wordsOf } from "./drawing";
import {
  answerLines,
  arcOf,
  areaOf,
  arrowLine,
  choiceLayer,
  clockAt,
  clockOf,
  inMiddle,
  noteLines,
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

  test.prop([form, words, fc.nat(3), between(0, 1)])(
    "of a choice are filled or have an edge around them",
    (place, texts, chosen, strength) => {
      const pills = pillsOf<Tone>(place, "a", texts, strength, TONES, (i) => i === chosen);
      const layer = choiceLayer<Tone>(pills, { filled: "on", edge: "beside" });
      const [filled, others] = [pills.filter(({ on }) => on), pills.filter(({ on }) => !on)];
      expect(layer.surfaces).toEqual(
        filled.map(({ key, outline }) => ({ key, outline, tone: "on", light: 1, strength })),
      );
      expect(layer.lines.map(({ key }) => key)).toEqual(others.map(({ key }) => `${key} edge`));
      for (const [i, { points, tone, strength: shown }] of layer.lines.entries()) {
        const { outline = [] } = others[i] ?? {};
        // The line goes around the pill one time and then along its first part again.
        expect(points.slice(0, outline.length)).toEqual(outline);
        expect(points.slice(outline.length)).toEqual(outline.slice(0, 2));
        expect([tone, shown]).toEqual(["beside", strength]);
      }
      expect(layer.labels.map(wordsOf)).toEqual(texts);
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

describe("a clock with buttons", () => {
  test.prop([between(1, 9), between(0.5, 3), between(-40, 40)])(
    "has each time in the middle of its button",
    (height, room, y) => {
      const x = (time: number): number => 20 * time;
      const times = clockOf<Tone>({ clock: y, button: [room, height] }, 5, x, (time) =>
        time === 2 ? "on" : "off",
      );
      expect(times.map(({ text }) => wordsOf(text))).toEqual([1, 2, 3, 4, 5].map(clockAt));
      for (const { time, text, outline } of times) {
        expect(text.parts.map(({ tone }) => tone)).toEqual([time === 2 ? "on" : "off"]);
        const [xs, ys] = [outline.map(([at]) => at), outline.map(([, at]) => at)];
        const [left, right] = edgesOf(text);
        expect(Math.min(...xs)).toBeCloseTo(left - room, 6);
        expect(Math.max(...xs)).toBeCloseTo(right + room, 6);
        expect((left + right) / 2).toBeCloseTo(x(time), 6);
        expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(height, 6);
        expect((Math.max(...ys) + Math.min(...ys)) / 2).toBeCloseTo(y, 6);
      }
    },
  );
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

describe("the note at the bottom", () => {
  it("has one line, or one line for each part", () => {
    const parts = ["One.", "Two."];
    expect(
      noteLines("note", { half: 40, note: { y: 45, size: 3, line: null } }, parts, "a", 1).map(
        wordsOf,
      ),
    ).toEqual(["One. Two."]);
    const tall = noteLines("note", { half: 40, note: { y: 45, size: 3, line: 4 } }, parts, "a", 1);
    expect(tall.map(wordsOf)).toEqual(parts);
    expect(tall[1]?.at[1]).toBeGreaterThan(tall[0]?.at[1] ?? 0);
  });
});

describe("the answer of a scene", () => {
  it("is at the place of the notes, in its own size and style", () => {
    const parts = ["One thing.", "And two."];
    const form = (line: number | null) => ({ half: 40, note: { y: 45, size: 3, line }, answer: 6 });
    const wide = answerLines(form(null), parts, "a", 0.5);
    expect(wide.map(wordsOf)).toEqual(["One thing. And two."]);
    expect(wide).toMatchObject([{ size: 6, style: "value", strength: 0.5 }]);
    const tall = answerLines(form(4), parts, "a", 1);
    expect(tall.map(wordsOf)).toEqual(parts);
    for (const text of [...wide, ...tall]) {
      expectClose(edgesOf(text)[0], -40);
    }
    const [first, second] = tall.map(({ at }) => at[1]);
    expect(first).toBe(wide[0]?.at[1]);
    expectClose((second ?? 0) - (first ?? 0), 4);
    expect(Math.abs((first ?? 0) - 45)).toBeLessThan(2);
  });
});

describe("an arrow as a line", () => {
  test.prop([fc.tuple(between(-80, 80), between(-40, 40)), between(1, 20), between(0, 1)])(
    "goes to the right, and the two sides of its head start at its tip",
    (from, width, strength) => {
      const arrow = arrowLine("arrow", from, width, "a", strength);
      const [start, tip, upper, again, lower] = arrow.points;
      expect([start, arrow.strength]).toEqual([from, strength]);
      expect(again).toEqual(tip);
      expectClose((tip?.[0] ?? 0) + 200, from[0] + width + 200);
      expect(tip?.[1]).toBe(from[1]);
      // The two sides go back from the tip, one up and one down, by the same way.
      expect(upper?.[0]).toBe(lower?.[0]);
      expect(upper?.[0] ?? 0).toBeLessThan(tip?.[0] ?? 0);
      expect(upper?.[0] ?? 0).toBeGreaterThan(from[0] + width / 2);
      expect(upper?.[1] ?? 0).toBeLessThan(from[1]);
      expectClose((upper?.[1] ?? 0) + (lower?.[1] ?? 0) + 200, 2 * from[1] + 200);
    },
  );
});
