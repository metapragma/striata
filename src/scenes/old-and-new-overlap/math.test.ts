import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { captionsOf, restsOf } from "../../test/film";
import {
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, type LoopParams, model, OWN, ROUNDS, shotOf, type Tone } from "./math";
import { FILM, NOTES } from "./math/film";
import { type Box, boxesOf, mostUntil, TABLE, WAYS, type Way } from "./math/lives";
import { scene } from "./scene";
import { tones } from "./symbols";

/** What a program does with its memory, in order. */
type Event = readonly [does: "make" | "read" | "free", place: number, total: number];

/**
 * The other way to run a loop: a program with a memory, and no times. A block is a call of a function, and its
 * box is freed when the call returns.
 */
function runLoop(way: Way, numbers: readonly number[]) {
  const memory: (number | null)[] = [];
  const events: Event[] = [];
  let [most, writes] = [0, 0];
  const make = (total: number): number => {
    const hole = memory.indexOf(null);
    const place = hole === -1 ? memory.length : hole;
    memory[place] = total;
    writes += 1;
    most = Math.max(most, memory.filter((one) => one !== null).length);
    events.push(["make", place, total]);
    return place;
  };
  const read = (place: number): number => {
    const total = memory[place];
    if (total === null || total === undefined) {
      throw new Error(`Place ${place} is empty.`);
    }
    events.push(["read", place, total]);
    return total;
  };
  const free = (place: number): void => {
    events.push(["free", place, memory[place] ?? Number.NaN]);
    memory[place] = null;
  };
  const block = <Value>(total: number, body: (place: number) => Value): Value => {
    const place = make(total);
    const value = body(place);
    free(place);
    return value;
  };
  /** The new total. The new box is there before the last read of the old one. */
  const next = (old: number, number: number) => (memory[old] ?? Number.NaN) + number;

  const rounds = (old: number, left: readonly number[]): number => {
    const [number, ...others] = left;
    if (number === undefined) {
      return read(old);
    }
    return block(next(old, number), (place) => {
      read(old);
      return rounds(place, others);
    });
  };
  const result =
    way === "blocks"
      ? block(0, (place) => rounds(place, numbers))
      : way === "copy"
        ? block(0, (old) => {
            for (const number of numbers) {
              block(next(old, number), (place) => {
                read(old);
                memory[old] = read(place);
                writes += 1;
              });
            }
            return read(old);
          })
        : (() => {
            let old = make(0);
            for (const number of numbers) {
              const place = make(next(old, number));
              read(old);
              free(old);
              old = place;
            }
            const last = read(old);
            free(old);
            return last;
          })();
  return { result, events, most, writes };
}

/** The events that the bars of a loop show, in the order of their times. */
const eventsOf = (boxes: readonly Box[]): readonly Event[] =>
  boxes
    .flatMap(({ place, from, to, needs }) => [
      { time: from, event: ["make", place, needs[0]?.total ?? Number.NaN] as Event },
      ...needs.map((need) => ({ time: need.to, event: ["read", place, need.total] as Event })),
      { time: to, event: ["free", place, needs.at(-1)?.total ?? Number.NaN] as Event },
    ])
    .toSorted((one, other) => one.time - other.time)
    .map(({ event }) => event);

const COUNTS = TABLE.map((_, i) => i + 1);
const LOOPS = WAYS.flatMap((way) => COUNTS.map((rounds) => ({ way, rounds })));

describe("the rules", () => {
  it("do the same as a program with a memory", () => {
    for (const { way, rounds } of LOOPS) {
      const told = runLoop(way, TABLE.slice(0, rounds));
      const boxes = boxesOf(way, rounds);
      expect([way, rounds, eventsOf(boxes)]).toEqual([way, rounds, told.events]);
      expect(mostUntil(boxes, Number.POSITIVE_INFINITY)).toBe(told.most);
      expect(told.result).toBe(TABLE.slice(0, rounds).reduce((sum, one) => sum + one, 0));
    }
  });

  const areApart = (a: Box, b: Box): boolean => a.to <= b.from || b.to <= a.from;
  const isInside = (a: Box, b: Box): boolean => b.from <= a.from && a.to <= b.to;
  const pairsOf = (boxes: readonly Box[]) =>
    boxes.flatMap((a, i) => boxes.slice(i + 1).map((b) => [a, b] as const));

  it("nest the boxes of blocks, and let the freed ones cross", () => {
    for (const { way, rounds } of LOOPS) {
      const pairs = pairsOf(boxesOf(way, rounds));
      const crossed = pairs.filter(
        ([a, b]) => !areApart(a, b) && !isInside(a, b) && !isInside(b, a),
      );
      const expected = way === "free" ? COUNTS.slice(0, rounds).map((one) => [one - 1, one]) : [];
      expect(crossed.map(([a, b]) => [a.round, b.round])).toEqual(expected);
      // Two boxes at one place are never there together.
      expect(pairs.every(([a, b]) => a.place !== b.place || areApart(a, b))).toBe(true);
    }
  });

  it("never need more than two boxes at once, and need each box from its start on", () => {
    for (const { way, rounds } of LOOPS) {
      const boxes = boxesOf(way, rounds);
      const needs = boxes.flatMap((box) => box.needs);
      for (const { from: time } of needs) {
        const now = needs.filter(({ from, to }) => from <= time && time < to);
        expect(now.length).toBeLessThanOrEqual(2);
      }
      for (const box of boxes) {
        expect(box.needs[0]?.from).toBe(box.from);
        const ends = box.needs.flatMap(({ from, to }) => [from, to]);
        expect(ends).toEqual(ends.toSorted((a, b) => a - b));
        expect(box.to).toBeGreaterThanOrEqual(ends.at(-1) ?? Number.NaN);
      }
    }
  });

  test.prop([fc.array(fc.integer({ min: -9, max: 9 }), { minLength: 1, maxLength: 60 })])(
    "need one box more than rounds with blocks, and two boxes with a repair",
    (numbers) => {
      const all = WAYS.map((way) => runLoop(way, numbers));
      expect(new Set(all.map(({ result }) => result)).size).toBe(1);
      expect(all.map(({ most }) => most)).toEqual([numbers.length + 1, 2, 2]);
      // The copy writes each new total two times.
      expect(all.map(({ writes }) => writes - 1)).toEqual([
        numbers.length,
        numbers.length,
        2 * numbers.length,
      ]);
    },
  );

  /** The least boxes at once if the ends can wait, and `starts`: if the starts can be earlier, too. */
  function leastNested(rounds: number, starts: boolean): number {
    // In half rounds: a round makes its box at 2i, and reads the old box until 2i + 1.
    const last = 2 * rounds + 2;
    const lives = Array.from({ length: rounds + 1 }, (_, i) => [2 * i, Math.min(2 * i + 3, last)]);
    const most = (bars: readonly (readonly number[])[]) =>
      Math.max(
        ...bars.map(
          ([time = 0]) => bars.filter(([from = 0, to = 0]) => from <= time && time < to).length,
        ),
      );
    let least = Number.POSITIVE_INFINITY;
    const choose = (bars: readonly (readonly number[])[]): void => {
      if (bars.length > 0 && most(bars) >= least) {
        return;
      }
      const [from = 0, to = 0] = lives[bars.length] ?? [];
      if (bars.length === lives.length) {
        least = most(bars);
        return;
      }
      for (let start = starts ? 0 : from; start <= from; start += 1) {
        for (let end = to; end <= last; end += 1) {
          const crosses = bars.some(
            ([a = 0, b = 0]) =>
              (a < start && start < b && b < end) || (start < a && a < end && end < b),
          );
          if (!crosses) {
            choose([...bars, [start, end]]);
          }
        }
      }
    };
    choose([]);
    return least;
  }

  it("give the numbers of the research file", () => {
    expect([1, 2, 3, 4, 5].map((rounds) => leastNested(rounds, false))).toEqual([2, 3, 4, 5, 6]);
    expect([1, 2, 3, 4, 5].map((rounds) => leastNested(rounds, true))).toEqual([2, 2, 3, 3, 3]);
    const film = TABLE.slice(0, ROUNDS);
    const told = WAYS.map((way) => runLoop(way, film));
    expect(told.map(({ most, writes }) => [most, writes - 1 - film.length])).toEqual([
      [6, 0],
      [2, 0],
      [2, 5],
    ]);
    const places = (way: Way) => boxesOf(way, ROUNDS).map(({ place }) => place);
    expect([places("blocks"), places("free")]).toEqual([
      [0, 1, 2, 3, 4, 5],
      [0, 1, 0, 1, 0, 1],
    ]);
  });
});

type Picture = Drawing<Tone>;
type Place = readonly [number, number];
type Form = "drawing" | "tall";
const FORMS: readonly Form[] = ["drawing", "tall"];
const TRY: LoopParams = { shot: shotOf("try"), guess: 0, ...OWN };
const at = (shot: string, form: Form = "drawing"): Picture =>
  model({ ...TRY, shot: shotOf(shot) })[form];
const atTime = (t: number): LoopParams => scene.frame(t, {}).params as unknown as LoopParams;
const EVERY = 1 / 24;
const PLAYED = Array.from({ length: Math.floor(scene.duration / EVERY) }, (_, i) => {
  const { caption, params } = scene.frame(i * EVERY, {});
  return { t: i * EVERY, caption, params: params as unknown as LoopParams };
});

const textIn = ({ parts }: { readonly parts: readonly { readonly text: string }[] }): string =>
  parts.map(({ text }) => text).join("");
const sidesOf = (corners: readonly Place[]) => {
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};
type Sides = ReturnType<typeof sidesOf>;
const middleOf = ({ left, right, top, bottom }: Sides): Place => [
  (left + right) / 2,
  (top + bottom) / 2,
];
/** The labels that a person can see, each with its place. */
const wordsIn = (picture: Picture) =>
  labelsOf(picture)
    .filter(({ strength }) => strength > 0.5)
    .map((label) => ({ label, text: textIn(label), sides: sidesOf(lettersOf(label)) }));
/** The color of a part, and how far it is on the way to it. */
const lightOf = (tone: Picture["labels"][number]["parts"][number]["tone"]) =>
  typeof tone === "string"
    ? { tone, k: 1 }
    : { tone: tone.k < 0.5 ? tone.from : tone.to, k: tone.k };

/**
 * The bars of a picture, only from what a person sees. The places are counted from the lowest bar on. A bar is
 * all of the surfaces that touch each other at the same height: the bright parts, and the dark part under them.
 */
function barsIn(picture: Picture) {
  const words = wordsIn(picture);
  const all = picture.surfaces
    .filter(({ tone, strength }) => /^(even|odd)$/.test(tone) && strength > 0.5)
    .map(({ tone, light, outline }) => ({ tone, light, sides: sidesOf(outline) }));
  const heights = [...new Set(all.map(({ sides }) => Math.round(middleOf(sides)[1] * 1e6)))]
    .toSorted((a, b) => b - a)
    .map((y) => y / 1e6);
  return heights.flatMap((y, place) => {
    const inRow = all
      .filter(({ sides }) => Math.abs(middleOf(sides)[1] - y) < 1e-3)
      .toSorted((a, b) => a.sides.left - b.sides.left || b.sides.right - a.sides.right);
    const bars: { left: number; right: number; parts: typeof inRow }[] = [];
    for (const one of inRow) {
      const last = bars.at(-1);
      if (last !== undefined && one.sides.left < last.right - 1e-6) {
        last.parts.push(one);
        last.right = Math.max(last.right, one.sides.right);
      } else {
        bars.push({ left: one.sides.left, right: one.sides.right, parts: [one] });
      }
    }
    return bars.map(({ left, right, parts }) => {
      expect(new Set(parts.map(({ tone }) => tone)).size).toBe(1);
      const bright = parts.filter(({ light }) => light === 1);
      return {
        place,
        tone: parts[0]?.tone,
        left,
        right,
        top: Math.min(...parts.map(({ sides }) => sides.top)),
        bottom: Math.max(...parts.map(({ sides }) => sides.bottom)),
        needs: bright.map(({ sides }) => ({
          left: sides.left,
          right: sides.right,
          text: words
            .filter(({ sides: word, text }) => isIn(middleOf(word), sides) && /^\d+$/.test(text))
            .map(({ text }) => text)
            .join(" "),
        })),
      };
    });
  });
}
type Bar = ReturnType<typeof barsIn>[number];

/** The most bars over one upright line. */
const mostOver = (bars: readonly { readonly left: number; readonly right: number }[]): number =>
  Math.max(
    0,
    ...bars.map(({ left }) => bars.filter((one) => one.left <= left && left < one.right).length),
  );

/** The numbers of the table under the bars, from left to right. `bright`: their round has started. */
const tableIn = (picture: Picture) =>
  wordsIn(picture)
    .filter(({ text }) => /^\+\d+$/.test(text))
    .toSorted((one, other) => one.sides.left - other.sides.left)
    .map(({ label, text, sides }) => ({
      number: Number(text),
      left: sides.left,
      isBright: label.parts.every(({ tone }) => lightOf(tone).tone === "ink"),
    }));

/** The large numbers, each with the words behind it. */
const countsIn = (picture: Picture): readonly string[] => {
  const words = wordsIn(picture);
  return words
    .filter(({ label }) => label.parts.every(({ tone }) => tone === "answer"))
    .map(({ label, text, sides }) => {
      const behind = words.find(({ label: { key } }) => key === `${label.key} words`);
      const gap = (behind?.sides.left ?? Number.NaN) - sides.right;
      expect(gap).toBeGreaterThan(1);
      expect(gap).toBeLessThan(3);
      return `${text} ${behind?.text}`;
    });
};

/**
 * Compares a picture with the program that has the numbers under its bars. `cut`: the boxes have the places of
 * the blocks, but they are freed early. `seen`: how many rounds have started. `copied`: how many copies are
 * done. `isDone`: the loop has ended.
 */
function expectLoop(
  picture: Picture,
  way: Way | "cut",
  rounds: number,
  {
    seen,
    copied,
    isDone,
  }: { readonly seen: number; readonly copied: number; readonly isDone: boolean },
): void {
  const table = tableIn(picture);
  expect(table.map(({ number }) => number)).toEqual(TABLE.slice(0, rounds));
  expect(table.map(({ isBright }) => isBright)).toEqual(table.map((_, i) => i < seen));
  const bars = barsIn(picture);
  const totals = [0, ...table.slice(0, seen)].map((_, i) =>
    table.slice(0, i).reduce((sum, { number }) => sum + number, 0),
  );

  // The bars in the order of their starts are the boxes that the program makes.
  const { events } = runLoop(way === "cut" ? "blocks" : way, TABLE.slice(0, rounds));
  const made = events.filter(([does]) => does === "make").slice(0, seen + 1);
  const inOrder = bars.toSorted((one, other) => one.left - other.left);
  expect(inOrder.map(({ place, needs }) => [place, needs[0]?.text])).toEqual(
    made.map(([, place, total]) => [place, `${total}`]),
  );

  // A bar starts at the number of its round, and all rounds are equally long.
  const [ground] = picture.lines.filter(({ key }) => key.endsWith(" ground"));
  const start = ground?.points[0]?.[0] ?? Number.NaN;
  const [first, second] = inOrder;
  expect(first?.left).toBeCloseTo(start, 6);
  const round = (second?.left ?? Number.NaN) - start;
  const inset = (table[0]?.left ?? Number.NaN) - (second?.left ?? Number.NaN);
  expect(inset).toBeGreaterThan(0);
  expect(inset).toBeLessThan(0.3 * round);
  for (const [i, { left }] of inOrder.entries()) {
    expect(left).toBeCloseTo(start + i * round, 6);
  }
  for (const [i, { left }] of table.entries()) {
    expect(left).toBeCloseTo(start + (i + 1) * round + inset, 1);
  }

  // The bright parts, in their order. Each total is needed until the next one is written.
  const needs = bars.flatMap((bar) => bar.needs.map((need) => ({ ...need, bar })));
  const copies = picture.lines.filter(({ key }) => / copy \d$/.test(key)).length;
  expect(copies).toBe(copied);
  for (const [i, total] of totals.entries()) {
    const own = needs
      .filter(({ text }) => text === `${total}`)
      .toSorted((one, other) => one.left - other.left);
    expect([total, own.length]).toEqual([total, i > 0 && i <= copied ? 2 : 1]);
    const [here, last] = [own[0], own.at(-1)];
    expect(here?.left).toBeCloseTo(start + i * round, 6);
    const next = start + (i + 1) * round;
    const isOver = i < seen || isDone;
    if (isOver) {
      expect(last?.right).toBeGreaterThan(next + 0.2 * round);
      expect(last?.right).toBeLessThan(next + 0.6 * round);
    }
    if (own.length === 2) {
      // The new box goes when the old one has the total.
      expect([here?.bar.place, last?.bar.place]).toEqual([1, 0]);
      expect(here?.right).toBeCloseTo(here?.bar.right ?? Number.NaN, 6);
      expect(last?.left).toBeCloseTo(here?.right ?? Number.NaN, 6);
    }
  }
  expect(needs.length).toBe(totals.length + copied);
  expect(mostOver(needs)).toBe(Math.min(2, totals.length));

  // A box that is freed early is gone after its last read. The others wait for the end of their blocks.
  const isEarly = way === "free" || way === "cut";
  for (const { right, needs: own } of bars) {
    const waits = right - Math.max(...own.map((need) => need.right));
    expect(waits).toBeGreaterThan(-1e-6);
    expect(!isEarly || waits < 1e-6).toBe(true);
  }

  // With blocks, each moment of a bar has a bar below it. A box that is freed early leaves a hole.
  const isOver = (above: Bar, below: Bar): boolean =>
    below.left <= above.left + 1e-6 && above.right <= below.right + 1e-6;
  const hanging = bars.filter(
    (bar) => bar.place > 0 && !bars.some((one) => one.place === bar.place - 1 && isOver(bar, one)),
  );
  expect(hanging.length > 0).toBe(isEarly);
  // Two bars beside each other in time never have the same color.
  for (const [i, bar] of inOrder.entries()) {
    const others = inOrder.filter(
      (one, k) => k !== i && one.left < bar.right - 1e-6 && bar.left < one.right - 1e-6,
    );
    for (const other of others.filter((one) => Math.abs(one.place - bar.place) === 1)) {
      expect(other.tone).not.toBe(bar.tone);
    }
  }
  if (isDone && !isEarly) {
    // The blocks end one after the other, and the last one to start is the first one.
    const chain = bars.filter(({ place }) => way === "blocks" || place === 0);
    const ends = chain.map(({ right }) => right);
    expect(ends).toEqual(ends.toSorted((a, b) => b - a));
    expect(new Set(ends).size).toBe(ends.length);
  }
}

/** The outlines with the word "hole" in them. */
const holesIn = (picture: Picture): readonly Sides[] =>
  picture.lines
    .filter(({ key, strength }) => /hole$/.test(key) && strength > 0.5)
    .map(({ points }) => {
      const sides = sidesOf(points);
      const inside = wordsIn(picture).filter(({ sides: word }) => isIn(middleOf(word), sides));
      expect(inside.map(({ text }) => text)).toEqual(["hole"]);
      return sides;
    });

/** There is one hole. It is under the second bar, from the end of the lowest bar on. */
function expectHole(picture: Picture): void {
  const [hole, more] = holesIn(picture);
  expect(more).toBe(undefined);
  const [lower, upper] = barsIn(picture);
  const gap = (hole?.left ?? Number.NaN) - (lower?.right ?? Number.NaN);
  expect(gap).toBeGreaterThan(0);
  expect(gap).toBeLessThan(1);
  expect(hole?.right).toBeCloseTo(upper?.right ?? Number.NaN, 6);
  expect(hole?.top).toBeCloseTo(lower?.top ?? Number.NaN, 6);
  expect(hole?.bottom).toBeCloseTo(lower?.bottom ?? Number.NaN, 6);
}

/** The shots of the loop. `counts`: the large numbers. */
const SHOTS: readonly {
  readonly shot: string;
  readonly way: Way | "cut";
  readonly seen: number;
  readonly copied?: number;
  readonly isDone?: boolean;
  readonly counts: readonly string[];
}[] = [
  { shot: "loop", way: "blocks", seen: 0, counts: [] },
  { shot: "both", way: "blocks", seen: 1, counts: [] },
  { shot: "waits", way: "blocks", seen: 1, counts: [] },
  { shot: "inside", way: "blocks", seen: 2, counts: [] },
  { shot: "ask", way: "blocks", seen: 2, counts: [] },
  { shot: "counted", way: "blocks", seen: 2, counts: ["3 boxes at once"] },
  { shot: "grown", way: "blocks", seen: 5, counts: ["6 boxes at once"] },
  { shot: "all ended", way: "blocks", seen: 5, isDone: true, counts: ["6 boxes at once"] },
  { shot: "hundred", way: "blocks", seen: 5, isDone: true, counts: ["6 boxes at once"] },
  { shot: "cut", way: "cut", seen: 5, isDone: true, counts: ["2 boxes at once"] },
  { shot: "again", way: "free", seen: 5, isDone: true, counts: ["2 boxes at once"] },
  { shot: "linear", way: "free", seen: 5, isDone: true, counts: ["2 boxes at once"] },
  { shot: "copy", way: "copy", seen: 1, counts: ["2 boxes at once", "0 copies"] },
  { shot: "down", way: "copy", seen: 1, copied: 1, counts: ["2 boxes at once", "1 copy"] },
  { shot: "next copy", way: "copy", seen: 2, copied: 1, counts: ["2 boxes at once", "1 copy"] },
  {
    shot: "copies",
    way: "copy",
    seen: 5,
    copied: 5,
    isDone: true,
    counts: ["2 boxes at once", "5 copies"],
  },
  {
    shot: "turns",
    way: "copy",
    seen: 5,
    copied: 5,
    isDone: true,
    counts: ["2 boxes at once", "5 copies"],
  },
];
const SETTINGS = COUNTS.flatMap((rounds) => WAYS.map((_, way) => ({ rounds, way })));

describe("the loop in the film", () => {
  it("has the bars that the program makes", () => {
    const loops = FILM.names.slice(FILM.names.indexOf("loop"), -1);
    // At "next run", the second run has started, but the first one still shows.
    expect(SHOTS.map(({ shot }) => shot)).toEqual(loops.filter((shot) => shot !== "next run"));
    for (const { shot, way, seen, copied = 0, isDone = false, counts } of SHOTS) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        if (seen === 0) {
          expect(barsIn(picture).map(({ place, needs }) => [place, needs[0]?.text])).toEqual([
            [0, "0"],
          ]);
          expect(tableIn(picture).map(({ number }) => number)).toEqual(TABLE.slice(0, ROUNDS));
        } else {
          expectLoop(picture, way, ROUNDS, { seen, copied, isDone });
        }
        expect([shot, countsIn(picture)]).toEqual([shot, counts]);
        // The large number is the most bars over one line.
        const [count] = counts;
        expect(count === undefined || count.startsWith(`${mostOver(barsIn(picture))} `)).toBe(true);
      }
    }
  });

  it("lets the old box wait when nobody needs it any more", () => {
    const [old, fresh] = barsIn(at("waits"));
    const [need] = old?.needs ?? [];
    expect(old?.right).toBeGreaterThan((need?.right ?? 0) + 5);
    expect(fresh?.needs[0]?.right).toBeCloseTo(fresh?.right ?? 0, 6);
    expect(textOf(at("waits"), "blocks word")).toBe("waits");
    expect(textOf(at("cut"), "blocks word")).toBe(undefined);
  });

  it("shows the first hole, and the third box takes it", () => {
    for (const form of FORMS) {
      expectHole(at("cut", form));
      const shots = FILM.names.filter((shot) => holesIn(at(shot, form)).length > 0);
      expect(shots).toEqual(["early", "cut", "next run"]);
      const [hole] = holesIn(at("cut", form));
      const inHole = barsIn(at("again", form)).filter(
        ({ place, left, right }) =>
          place === 0 && left < (hole?.right ?? Number.NaN) && right > (hole?.left ?? Number.NaN),
      );
      expect(inHole.map(({ needs }) => needs[0]?.text)).toEqual(["7"]);
    }
  });
});

/** The two blocks of the first step. */
function pairIn(picture: Picture) {
  const words = wordsIn(picture);
  return barsIn(picture).map(({ place, left, right, top, bottom }) => ({
    place,
    left,
    right,
    text: words
      .filter(({ sides }) => isIn(middleOf(sides), { left, right, top, bottom }))
      .map(({ text }) => text)
      .join(" "),
  }));
}

describe("the two blocks", () => {
  it("nest, and the inner one ends first", () => {
    for (const form of FORMS) {
      expect(pairIn(at("start", form))).toEqual([]);
      expect(pairIn(at("outer", form)).map(({ text }) => text)).toEqual(["outer block"]);
      // Both blocks are there now, and the inner one has its box on top.
      const now = pairIn(at("inner", form));
      expect(now.map(({ place, text }) => [place, text])).toEqual([
        [0, "outer block"],
        [1, "inner block"],
      ]);
      expect(now[1]?.right).toBeCloseTo(now[0]?.right ?? 0, 6);
      for (const shot of ["ended", "back"]) {
        const [outer, inner, more] = pairIn(at(shot, form));
        expect([outer?.text, inner?.text, more]).toEqual(["outer block", "inner block", undefined]);
        expect(inner?.left).toBeGreaterThan((outer?.left ?? 0) + 5);
        expect(inner?.right).toBeLessThan((outer?.right ?? 0) - 5);
        expect(at(shot, form).lines).toEqual([]);
      }
    }
  });

  it("show a hole under the inner one if the outer one ends too early", () => {
    for (const form of FORMS) {
      const picture = at("early", form);
      const [outer, inner] = pairIn(picture);
      expect(inner).toEqual(pairIn(at("ended", form))[1]);
      expect(outer?.right).toBeLessThan((inner?.right ?? 0) - 5);
      expectHole(picture);
    }
  });
});

describe("the loop of the person", () => {
  it("has the bars that the program makes", () => {
    for (const set of SETTINGS) {
      const way = WAYS[set.way] ?? "blocks";
      const copied = way === "copy" ? set.rounds : 0;
      const { most, writes } = runLoop(way, TABLE.slice(0, set.rounds));
      for (const form of FORMS) {
        const picture = model({ ...TRY, ...set })[form];
        expectLoop(picture, way, set.rounds, { seen: set.rounds, copied, isDone: true });
        expect(countsIn(picture)).toEqual([
          `${most} boxes at once`,
          ...(way === "copy" ? [`${copied} ${copied === 1 ? "copy" : "copies"}`] : []),
        ]);
        expect(writes - 1 - set.rounds).toBe(copied);
        expect(wordsIn(picture).filter(({ text }) => text === "waits").length).toBe(
          way === "blocks" ? 1 : 0,
        );
        // The choices that are filled are the choices of the person. Each other one has an edge.
        const wordAt = (corners: readonly Place[], tone: Tone) => {
          const word = wordsIn(picture).find(({ sides }) =>
            isIn(middleOf(sides), sidesOf(corners)),
          );
          expect(word?.label.parts.map((part) => part.tone)).toEqual([tone]);
          return word?.text;
        };
        const chosen = picture.surfaces
          .filter(({ tone }) => tone === "button")
          .map(({ outline }) => wordAt(outline, "ink"));
        const words = ["1", "2", "3", "4", "5", "6", "blocks", "free early", "copy"];
        expect(chosen).toEqual([`${set.rounds}`, words[6 + set.way]]);
        const others = picture.lines
          .filter(({ key }) => key.endsWith(" edge"))
          .map(({ points }) => wordAt(points, "muted"));
        expect(others.length).toBe(7);
        expect(new Set([...chosen, ...others])).toEqual(new Set(words));
        expect(wordsIn(picture).filter(({ text }) => text === "rounds").length).toBe(1);
      }
    }
  });

  it("has a round of the same length in each picture", () => {
    for (const form of FORMS) {
      const rounds = SETTINGS.map((set) => {
        const [first, second] = barsIn(model({ ...TRY, ...set })[form]).toSorted(
          (one, other) => one.left - other.left,
        );
        return (second?.left ?? 0) - (first?.left ?? 0);
      });
      expect(Math.max(...rounds) - Math.min(...rounds)).toBeLessThan(1e-6);
    }
  });

  it("has a caption that says what happens", () => {
    for (const set of SETTINGS) {
      const { caption } = scene.frame(scene.duration - 0.1, set);
      const { most, writes } = runLoop(WAYS[set.way] ?? "blocks", TABLE.slice(0, set.rounds));
      const copies = writes - 1 - set.rounds;
      const [rounds, copy] = [
        `${set.rounds} ${set.rounds === 1 ? "round" : "rounds"}`,
        `${copies} ${copies === 1 ? "copy" : "copies"}`,
      ];
      expect(caption).toBe(
        [
          `${rounds} ${set.rounds === 1 ? "piles" : "pile"} up ${most} boxes.`,
          `Freed early: ${most} boxes, no copy.`,
          `Copied down: ${most} boxes, ${copy}.`,
        ][set.way],
      );
      expect(copies).toBe(set.way === 2 ? set.rounds : 0);
    }
  });

  it("changes with a click", () => {
    for (const set of SETTINGS) {
      for (const form of FORMS) {
        const { areas } = model({ ...TRY, ...set })[form];
        const isSet = (key: keyof typeof OWN, value: number) =>
          set[key] === value && value !== OWN[key];
        expect(areas.map(({ label, set: values, pressed }) => [label, values, pressed])).toEqual([
          ["1 round", { rounds: 1 }, isSet("rounds", 1)],
          ...[2, 3, 4, 5, 6].map((rounds) => [
            `${rounds} rounds`,
            { rounds },
            isSet("rounds", rounds),
          ]),
          ['The way "blocks"', { way: 0 }, isSet("way", 0)],
          ['The way "free early"', { way: 1 }, isSet("way", 1)],
          ['The way "copy"', { way: 2 }, isSet("way", 2)],
        ]);
        expect(areas.every(({ tabStop }) => tabStop)).toBe(true);
      }
    }
  });

  it("has each click area around its words", () => {
    for (const form of FORMS) {
      for (const [shot, expected] of [
        ["ask", ["3", "5", "6"]],
        ["try", ["1", "2", "3", "4", "5", "6", "blocks", "free early", "copy"]],
      ] as const) {
        const picture = at(shot, form);
        const words = picture.areas.map(({ corners }) =>
          wordsIn(picture)
            .filter(({ sides }) => isIn(middleOf(sides), sidesOf(corners)))
            .map(({ text }) => text)
            .join(" "),
        );
        expect(words).toEqual(expected);
      }
    }
  });

  it("has its areas only in the last step, and the answers only at the question", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const { areas } = at(shot, form);
        const expected = shot === "ask" ? ANSWERS.length : shot === "try" ? 9 : 0;
        expect([shot, areas.length]).toEqual([shot, expected]);
        if (shot === "ask") {
          expect(areas.map(({ label, set }) => [label, set])).toEqual([
            ["3", { guess: 1 }],
            ["5", { guess: 2 }],
            ["6", { guess: 3 }],
          ]);
        }
      }
    }
  });
});

describe("the way from one shot to the next one", () => {
  /** The pictures between a shot and the next one. */
  const between = (from: string, form: Form): readonly Picture[] =>
    Array.from(
      { length: 199 },
      (_, i) => model({ ...TRY, shot: shotOf(from) + (i + 1) / 200 })[form],
    );
  const nowIn = ({ lines }: Picture) =>
    lines.filter(({ key, strength }) => key.endsWith(" now") && strength > 0.5);
  /** While a loop runs, a person sees the line of now. It goes only at the end. */
  const expectNow = (pictures: readonly Picture[], isLast: boolean) => {
    const shown = pictures.filter((picture) => nowIn(picture).length === 1).length;
    expect(shown).toBeGreaterThan((isLast ? 0.8 : 0.97) * pictures.length);
  };
  const mostNow = (bars: readonly Bar[], x: number): number =>
    bars.filter(({ left, right }) => left < x && x <= right + 1e-6).length;

  it("lets the pile grow with the time, and counts its boxes", () => {
    for (const form of FORMS) {
      const seen = between("counted", form).map((picture) => {
        const bars = barsIn(picture);
        const [now, more] = nowIn(picture);
        expect(more).toBe(undefined);
        const x = now?.points[0]?.[0] ?? Number.NaN;
        // Each box is there until now, and nothing is behind the line of now.
        expect(bars.every(({ right }) => Math.abs(right - x) < 1e-6)).toBe(true);
        expect(countsIn(picture)).toEqual([`${bars.length} boxes at once`]);
        // The line is as high as the pile.
        const top = Math.min(...(now?.points ?? []).map(([, y]) => y));
        const pile = Math.min(...bars.map((bar) => bar.top));
        expect(top).toBeLessThan(pile);
        expect(top).toBeGreaterThan(pile - 12);
        return { x, count: bars.length };
      });
      const xs = seen.map(({ x }) => x);
      expect(xs).toEqual(xs.toSorted((a, b) => a - b));
      expect([...new Set(seen.map(({ count }) => count))]).toEqual([3, 4, 5, 6]);
    }
  });

  it("ends the blocks from the top", () => {
    for (const form of FORMS) {
      const counts = between("grown", form).map((picture) => {
        const [now] = nowIn(picture);
        expect(countsIn(picture)).toEqual(["6 boxes at once"]);
        return now === undefined ? 0 : mostNow(barsIn(picture), now.points[0]?.[0] ?? Number.NaN);
      });
      expect(counts).toEqual(counts.toSorted((a, b) => b - a));
      expect(new Set(counts).size).toBeGreaterThan(4);
    }
  });

  it("frees each box earlier and earlier, and the number of boxes goes down", () => {
    for (const form of FORMS) {
      const pictures = between("hundred", form);
      const counts = pictures.map((picture) => {
        const bars = barsIn(picture);
        expect(bars.length).toBe(ROUNDS + 1);
        expect(countsIn(picture)).toEqual([`${mostOver(bars)} boxes at once`]);
        return mostOver(bars);
      });
      expect([...new Set(counts)]).toEqual([6, 5, 4, 3, 2]);
      const ends = pictures.map((picture) => barsIn(picture).map(({ right }) => right));
      for (const [i, now] of ends.entries()) {
        expect(now.every((end, k) => end <= (ends[i - 1]?.[k] ?? end) + 1e-6)).toBe(true);
      }
    }
  });

  it("runs the loop again, and each old bar goes before its new one comes", () => {
    for (const form of FORMS) {
      const last = barsIn(at("again", form));
      const first = barsIn(at("cut", form));
      const round = (first[1]?.left ?? Number.NaN) - (first[0]?.left ?? Number.NaN);
      const pictures = [...between("cut", form).slice(40), ...between("next run", form)];
      expectNow(pictures, true);
      for (const picture of pictures) {
        expect(countsIn(picture)).toEqual(["2 boxes at once"]);
        const bars = barsIn(picture);
        const totals = bars.map(({ needs }) => needs[0]?.text).filter((text) => text !== "");
        expect(new Set(totals).size).toBe(totals.length);
        // No bar lies on another one, also while it is weak.
        const surfaces = picture.surfaces.filter(({ key }) => /needed/.test(key));
        for (const [i, one] of surfaces.entries()) {
          const a = sidesOf(one.outline);
          for (const other of surfaces.slice(i + 1)) {
            const b = sidesOf(other.outline);
            const isApart =
              a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
            expect([one.key, other.key, isApart]).toEqual([one.key, other.key, true]);
          }
        }
        // The bars at the left of the line of now are as at the end.
        const [now] = nowIn(picture);
        const x = now?.points[0]?.[0] ?? Number.NEGATIVE_INFINITY;
        for (const { place, left } of bars.filter((bar) => bar.left < x - 1)) {
          const there = last.some((one) => one.place === place && Math.abs(one.left - left) < 1e-6);
          expect(there).toBe(true);
        }
        // The other ones wait for the line in their old places.
        for (const { top, left } of now === undefined
          ? []
          : first.filter((bar) => bar.left > x + 0.6 * round)) {
          const isThere = bars.some(
            (one) => Math.abs(one.top - top) < 1e-6 && Math.abs(one.left - left) < 1e-6,
          );
          expect(isThere).toBe(true);
        }
      }
    }
  });

  it("copies a total down only when nobody needs the old one, and then the new box goes", () => {
    for (const from of ["copy", "down", "next copy"]) {
      for (const form of FORMS) {
        expectNow(between(from, form), from === "next copy");
        for (const picture of between(from, form)) {
          const bars = barsIn(picture);
          const [old] = bars;
          const [now] = nowIn(picture);
          const x = now?.points[0]?.[0] ?? old?.right ?? Number.NaN;
          expect(now === undefined ? x : old?.right).toBeCloseTo(x, 6);
          const news = bars.filter(({ place }) => place === 1);
          expect(mostOver(bars)).toBeLessThanOrEqual(2);
          const lines = picture.lines.filter(({ key }) => / copy \d$/.test(key));
          const done = (old?.needs.length ?? 0) - 1;
          // Each line has a dot at its lower end.
          expect(picture.dots.map(({ at: place }) => place)).toEqual(
            lines.map(({ points: [, end] }) => end),
          );
          for (const [i, { points }] of lines.entries()) {
            const [[copyX, start], [endX, end]] = points as [Place, Place];
            expect(copyX).toBe(endX);
            // It goes down from the new box, between two bright parts of the old one.
            const source = news[i];
            expect(copyX).toBeGreaterThan(source?.left ?? Number.NaN);
            expect(copyX).toBeLessThan(x);
            expect(start).toBeGreaterThan(source?.top ?? Number.NaN);
            expect(start).toBeLessThan(source?.bottom ?? Number.NaN);
            expect(end).toBeGreaterThanOrEqual(start);
            // It is there when the old box has the new total.
            const middle = ((old?.top ?? Number.NaN) + (old?.bottom ?? Number.NaN)) / 2;
            expect(end).toBeLessThanOrEqual(middle + 1e-6);
            expect(i >= done || end > middle - 1e-6).toBe(true);
            const covers = old?.needs.some(({ left, right }) => left < copyX && copyX < right);
            expect(covers).toBe(false);
          }
          // Each copy that is done has given its total to the old box.
          const [, count] = countsIn(picture);
          expect(count?.startsWith(`${done} `)).toBe(true);
          const texts = old?.needs.map(({ text }) => text) ?? [];
          for (const [i, text] of texts.entries()) {
            expect(text === "" ? i === texts.length - 1 : true).toBe(true);
            expect(i === 0 || text === "" || text === news[i - 1]?.needs[0]?.text).toBe(true);
          }
        }
      }
    }
  });

  it("keeps the ground and the count from the second run to the third one", () => {
    for (const form of FORMS) {
      for (const { labels, lines } of between("linear", form)) {
        const strengths = [
          ...labels.filter(({ key }) => /^film (boxes|number)/.test(key)),
          ...lines.filter(({ key }) => key === "film ground"),
        ].map(({ strength }) => strength);
        expect(strengths.length).toBe(ROUNDS + 3);
        expect(Math.min(...strengths)).toBeCloseTo(1, 6);
        const count = labels.find(({ key }) => key === "film boxes");
        expect(count && textIn(count)).toBe("2");
      }
    }
  });

  it("makes a number of the table bright when its round starts, and never at once", () => {
    for (const form of FORMS) {
      const light = (place: number): readonly number[] =>
        model({ ...TRY, shot: place })
          [form].labels.filter(({ key }) => key.startsWith("film number"))
          .map(({ parts }) => (parts[0] === undefined ? 0 : lightOf(parts[0].tone).k));
      let before = light(shotOf("loop"));
      for (let place = shotOf("loop"); place <= shotOf("turns"); place += 1 / 400) {
        const now = light(place);
        expect(now.length).toBe(ROUNDS);
        expect(now.every((k) => k >= 0 && k <= 1)).toBe(true);
        const most = Math.max(...now.map((k, i) => Math.abs(k - (before[i] ?? 0))));
        expect([place, most < 0.25]).toEqual([place, true]);
        before = now;
      }
    }
  });

  it("has bright numbers only for the rounds that have started", () => {
    for (const form of FORMS) {
      const [first, second] = barsIn(at("cut", form));
      const start = first?.left ?? Number.NaN;
      const round = (second?.left ?? Number.NaN) - start;
      for (const from of ["counted", "cut", "next run", "copy", "down", "next copy"]) {
        for (const picture of between(from, form)) {
          const [now] = nowIn(picture);
          const time = ((now?.points[0]?.[0] ?? Number.NaN) - start) / round;
          // At the start of the second run, the numbers of the first run get quiet.
          for (const [i, { isBright }] of tableIn(picture).entries()) {
            if (time > 0.6 && Math.abs(time - (i + 1)) > 0.15) {
              expect([from, time, i, isBright]).toEqual([from, time, i, time > i + 1]);
            }
          }
        }
      }
    }
  });

  it("has no click areas", () => {
    for (const shot of FILM.names.slice(0, -1)) {
      const areas = between(shot, "drawing").flatMap((picture) => picture.areas);
      expect([shot, areas.length]).toEqual([shot, 0]);
    }
  });
});

describe("the picture", () => {
  it("has cream only for the counts, and dark words only on bright bars", () => {
    expect([tones.even, tones.odd, tones.answer]).toEqual(["sym-1", "sym-2", "sym-3"]);
    const pictures = [
      ...FILM.names.map((shot) => ({ ...TRY, shot: shotOf(shot) })),
      ...SETTINGS.map((set) => ({ ...TRY, ...set })),
    ];
    for (const p of pictures) {
      for (const form of FORMS) {
        const picture = model(p)[form];
        const { surfaces, lines, dots } = picture;
        const marks = [...surfaces, ...lines, ...dots];
        expect(marks.some(({ tone }) => tone === "answer")).toBe(false);
        const cream = wordsIn(picture).filter(({ label }) =>
          label.parts.some(({ tone }) => tone === "answer"),
        );
        expect(cream.every(({ label: { key } }) => / (boxes|copies)$/.test(key))).toBe(true);
        for (const { label, sides } of wordsIn(picture)) {
          const under = surfaces.findLast(({ outline }) => isIn(middleOf(sides), sidesOf(outline)));
          const isBright =
            under !== undefined && under.light === 1 && /^(even|odd)$/.test(under.tone);
          const isDark = label.parts.every(({ tone }) => tone === "dark");
          expect([label.key, isDark]).toEqual([label.key, isBright]);
        }
      }
    }
  });

  it("stands on a finished picture when a person goes to a step", () => {
    const shots = scene.steps.map(({ still }) => atTime(still).shot);
    expect(shots.every(Number.isInteger)).toBe(true);
  });

  it("has nothing that comes or goes at once, as it plays", () => {
    const LONG = 4;
    for (const form of FORMS) {
      const pictureAt = (place: number) => model(atTime(place * LONG))[form];
      expect(jumpsOf(pictureAt, (scene.duration - 0.01) / LONG, "lines too")).toEqual([]);
    }
  });

  it("never lets a box flash", () => {
    for (const form of FORMS) {
      const pictures = PLAYED.map(({ params: p }) => {
        const picture = model(p)[form];
        const surfaces = picture.surfaces.map((one) => ({ ...one, light: one.strength }));
        return { ...picture, surfaces };
      });
      expect(flashesIn(pictures, 5)).toEqual([]);
    }
  });

  const expectInOrder = (p: LoopParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["answer", "rounds", "way"])).toEqual([]);
    }
  };

  it("stays inside of its edges, and no text lies on another one", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      if (i % 3 === 0) {
        expectInOrder(p);
      }
    }
    for (const set of SETTINGS) {
      expectInOrder({ ...TRY, ...set });
    }
  });

  it("has each text in a bar or a pill, or outside of it, but not on its edge", () => {
    const pictures = [
      ...PLAYED.filter((_, i) => i % 6 === 0).map(({ params: p }) => p),
      ...SETTINGS.map((set) => ({ ...TRY, ...set })),
    ];
    for (const p of pictures) {
      for (const form of FORMS) {
        const picture = model(p)[form];
        const edges = [
          ...picture.surfaces.map(({ key, outline }) => ({ key, sides: sidesOf(outline) })),
          ...picture.lines
            .filter(({ key }) => !key.endsWith(" now"))
            .map(({ key, points }) => ({ key, sides: sidesOf(points) })),
        ];
        for (const text of labelsOf(picture)) {
          const [[left], [right]] = lettersOf(text);
          // The letters of these words have no part below the line.
          const [middle, half] = [text.at[1], 0.36 * text.size];
          const [top, bottom] = [middle - half, middle + half];
          for (const { key, sides: box } of edges) {
            const apart =
              left > box.right || right < box.left || top > box.bottom || bottom < box.top;
            const inside = isIn([left, top], box) && isIn([right, bottom], box);
            expect([p.shot, form, text.key, key, apart || inside]).toEqual([
              p.shot,
              form,
              text.key,
              key,
              true,
            ]);
          }
        }
      }
    }
  });

  it("says the same words in both forms", () => {
    const allIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ strength }) => strength > 0.99)
        .map(textIn)
        .join(" ");
    // On a phone, the bar of the old box is too short for this word before the pile grows.
    for (const shot of FILM.names) {
      const word = shot === "waits" ? " waits" : "";
      expect(allIn(at(shot)).replace(word, "")).toBe(allIn(at(shot, "tall")));
    }
  });
});

describe("the words", () => {
  const story: Readonly<Record<string, readonly (readonly [caption: string, shot: string])[]>> = {
    blocks: [
      ["A box lives as long as its block.", "outer"],
      ["A block in it puts its box on top.", "inner"],
      ["The inner block must end first.", "ended"],
      ["The outer block cannot end first.", "back"],
    ],
    round: [
      ["A loop adds 3, 4, 2, 5 and 1.", "loop"],
      ["Old and new are needed together.", "both"],
      ["Then nobody needs the old box.", "waits"],
    ],
    pile: [
      ["Round 2 runs in the new block.", "inside"],
      ["How many boxes after 5 rounds?", "ask"],
      ["It takes 6 boxes.", "grown"],
      ["But only 2 are needed at once.", "hundred"],
    ],
    free: [
      ["Free each box after its last read.", "cut"],
      ["The next box can use the hole.", "again"],
      ["But no block says when to free.", "linear"],
    ],
    copy: [
      ["Or copy the new total down.", "copy"],
      ["Then the new block can end.", "down"],
      ["But each round makes a copy.", "turns"],
    ],
    try: [["3 rounds pile up 4 boxes.", "try"]],
  };

  it("tell the story, and each caption has its picture", () => {
    for (const { id } of scene.steps) {
      expect([id, captionsOf(scene, id)]).toEqual([id, story[id]?.map(([caption]) => caption)]);
    }
    const pairs = Object.values(story).flat();
    expect([...restsOf(scene)]).toEqual(pairs.map(([caption, shot]) => [caption, shotOf(shot)]));
  });

  it("have the numbers of the picture", () => {
    const numbers = tableIn(at("loop")).map(({ number }) => number);
    const [last, ...others] = numbers.toReversed();
    expect(story.round?.[0]?.[0]).toBe(
      `A loop adds ${others.toReversed().join(", ")} and ${last}.`,
    );
    const bars = barsIn(at("grown"));
    expect(numbers.length).toBe(ROUNDS);
    expect(story.pile?.[1]?.[0]).toBe(`How many boxes after ${numbers.length} rounds?`);
    expect(story.pile?.[2]?.[0]).toBe(`It takes ${bars.length} boxes.`);
    const needs = bars.flatMap((bar) => bar.needs);
    expect(story.pile?.[3]?.[0]).toBe(`But only ${mostOver(needs)} are needed at once.`);
    const [first, second] = bars.map((bar) => bar.needs[0]?.text);
    expect(NOTES.overlap[1]).toBe(`But the ${second} is needed longer than the ${first}.`);
    expect(NOTES.overlap[0]).toBe(`Round 1 reads the ${first} while it writes the ${second}.`);
    expect(NOTES.inside[0]).toBe(`Round 2 needs the ${second}, and the box of the ${second}`);
    expect(NOTES.reads.join(" ")).toBe(
      `Round 1 again: it reads the ${first} and writes the ${second} into a new box.`,
    );
    const hundred = Array.from({ length: 100 }, () => 1);
    expect(NOTES.hundred[0]).toContain(
      `100 rounds would take ${runLoop("blocks", hundred).most} boxes.`,
    );
  });

  it("answer the person", () => {
    // The answer stands there as soon as the picture goes on.
    const t = PLAYED.find(({ params: p }) => p.shot > shotOf("ask"))?.t ?? 0;
    expect(scene.frame(t - 2 * EVERY, {}).caption).toBe("How many boxes after 5 rounds?");
    const after = [{}, { guess: 1 }, { guess: 2 }, { guess: 3 }];
    // As many as in the picture of the question, one for each round, and one more.
    const seen = countsIn(at("counted"))[0]?.split(" ")[0];
    expect(ANSWERS).toEqual([seen, `${ROUNDS}`, `${ROUNDS + 1}`]);
    expect(seen).toBe("3");
    expect(after.map((set) => scene.frame(t, set).caption)).toEqual([
      "It takes 6 boxes.",
      "No, it takes 6 boxes.",
      "No, it takes 6 boxes.",
      "Right: it takes 6 boxes.",
    ]);
  });

  it("have each note at its caption", () => {
    const told = PLAYED.flatMap(({ caption, params: p }, i) => {
      const isAtRest = PLAYED[i + 1]?.params.shot === p.shot;
      const shown = Object.entries(FILM.at(p.shot).notes).flatMap(([id, k]) =>
        k === 1 ? [id] : [],
      );
      return isAtRest ? shown.map((id) => `${id}: ${caption}`) : [];
    });
    expect([...new Set(told)]).toEqual([
      "block: A box lives as long as its block.",
      "axes: A block in it puts its box on top.",
      "stack: The inner block must end first.",
      "hole: The outer block cannot end first.",
      "table: A loop adds 3, 4, 2, 5 and 1.",
      "overlap: Old and new are needed together.",
      "above: Then nobody needs the old box.",
      "inside: Round 2 runs in the new block.",
      "bright: But only 2 are needed at once.",
      "hundred: But only 2 are needed at once.",
      "cut: Free each box after its last read.",
      "again: The next box can use the hole.",
      "linear: But no block says when to free.",
      "reads: Or copy the new total down.",
      "down: Then the new block can end.",
      "price: But each round makes a copy.",
      "turns: But each round makes a copy.",
    ]);
    expect(new Set(told.map((one) => one.split(":")[0]))).toEqual(new Set(Object.keys(NOTES)));
  });
});
