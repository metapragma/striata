import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { captionsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type IdleParams, LONGER, model } from "./math";
import { FILM, OWN_LOADS, ownShot, REQUESTS, shotOf } from "./math/film";
import {
  ARRIVALS,
  averageInLongLine,
  COUNT,
  FRAME,
  GAPS,
  type Gaps,
  LOADS,
  runOf,
  waitingOf,
  workFor,
} from "./math/queue";
import { scene } from "./scene";
import { tones } from "./symbols";

const sum = (numbers: readonly number[]): number => numbers.reduce((a, b) => a + b, 0);

/** What a request gets, in milliseconds. */
interface Seen {
  comes: number;
  starts: number;
  ends: number;
}
/**
 * The disk, one millisecond after the other: in each one, it works on the oldest request that is there.
 * `free` has the milliseconds without work before the last request is done.
 */
function ticksOf(arrivals: readonly number[], work: number) {
  const requests = arrivals.map((comes) => ({ comes, left: work, starts: -1, ends: -1 }));
  const free: number[] = [];
  for (let ms = 0; requests.some(({ left }) => left > 0); ms++) {
    const first = requests.find(({ comes, left }) => comes <= ms && left > 0);
    if (first === undefined) {
      free.push(ms);
      continue;
    }
    first.starts = first.starts < 0 ? ms : first.starts;
    first.left--;
    first.ends = ms + 1;
  }
  const pieces: readonly Seen[] = requests.map(({ comes, starts, ends }) => ({
    comes,
    starts,
    ends,
  }));
  const waits = pieces.map(({ comes, starts }) => starts - comes);
  return { pieces, free, waits, waiting: sum(waits), longest: Math.max(...waits) };
}
/** Twelve requests fill the time of the picture, if each one needs 20 ms. */
const ticksAt = (gaps: Gaps, load: number) => ticksOf(ARRIVALS[gaps], load / 5);

describe("the disk", () => {
  test.prop([
    fc.array(fc.integer({ min: 0, max: 60 }), { minLength: 1, maxLength: 14 }),
    fc.integer({ min: 1, max: 20 }),
  ])("does what a clock gives that goes one millisecond after the other", (gaps, work) => {
    const arrivals = gaps.map((_, i) => sum(gaps.slice(0, i + 1)));
    const { pieces, waiting } = ticksOf(arrivals, work);
    expect(runOf(arrivals, work)).toEqual(pieces);
    expect(waitingOf(runOf(arrivals, work))).toBe(waiting);
  });

  it("gets the same work in the same time with even and with uneven gaps", () => {
    for (const gaps of ["even", "uneven"] as const) {
      expect(ARRIVALS[gaps]).toHaveLength(COUNT);
      expect(ARRIVALS[gaps][0]).toBe(0);
      expect([...ARRIVALS[gaps]].sort((a, b) => a - b)).toEqual(ARRIVALS[gaps]);
      for (let { min: load, max, step } = OWN_LOADS; load <= max; load += step) {
        // All work comes and is done in the time of the picture, so the load is the share of the work.
        const { pieces } = ticksAt(gaps, load);
        expect(pieces.at(-1)?.ends).toBeLessThanOrEqual(FRAME);
        expectClose((COUNT * workFor(load)) / FRAME, load / 100);
      }
    }
  });

  it("lets nobody wait with even gaps, as long as each piece of work fits in its gap", () => {
    for (let work = 1; work <= 20; work++) {
      expect(ticksOf(ARRIVALS.even, work).waiting).toBe(0);
    }
    expect(ticksOf(ARRIVALS.even, 21).waiting).toBeGreaterThan(0);
  });

  it("lets requests wait with even gaps too, if their work is uneven", () => {
    // Work of 9 and of 27 ms in turn: 18 ms on average, so the load is 90%.
    let [free, waiting] = [0, 0];
    ARRIVALS.even.forEach((comes, i) => {
      const starts = Math.max(comes, free);
      waiting += starts - comes;
      free = starts + (i % 2 === 0 ? 27 : 9);
    });
    expect(waiting).toBeGreaterThan(0);
  });

  it("has the average of a very long line, calculated in a second way", () => {
    for (const load of LOADS) {
      expect(averageOfLongLine(load)).toBeCloseTo(averageInLongLine(load), 6);
    }
  });
});

/**
 * The average waiting with random gaps, from the number of requests that are there when one is done.
 * `come[k]`: so probable is it that k or more requests come while one is done. Then each number of
 * requests follows from the smaller ones, and all parts of the sum are positive.
 */
function averageOfLongLine(load: number): number {
  const share = load / 100;
  const most = 1500;
  const exactly = [Math.exp(-share)];
  for (let k = 1; k < 200; k++) {
    exactly.push(((exactly[k - 1] ?? 0) * share) / k);
  }
  const come = exactly.map((_, k) => sum(exactly.slice(k)));
  const here = [1 - share];
  for (let n = 1; n < most; n++) {
    let flow = (here[0] ?? 0) * (come[n] ?? 0);
    for (let i = Math.max(1, n - 199); i < n; i++) {
      flow += (here[i] ?? 0) * (come[n - i + 1] ?? 0);
    }
    here.push(flow / (exactly[0] ?? 1));
  }
  expect(sum(here)).toBeCloseTo(1, 9);
  // One request comes each 20 ms, so the average number of requests gives the average time.
  const time = sum(here.map((chance, n) => chance * n)) * 20;
  return time - load / 5;
}

const REST: IdleParams = { shot: 0, now: 0, waits: 0, longer: 0, load: 50, gaps: 1 };
const paramsAt = (t: number): IdleParams => ({ ...REST, ...scene.frame(t, {}).params });
const OWN = shotOf("own");
/** Each choice of the person in the last step. */
const CHOICES: readonly IdleParams[] = GAPS.flatMap((_, gaps) =>
  Array.from({ length: (OWN_LOADS.max - OWN_LOADS.min) / OWN_LOADS.step + 1 }, (_step, i) => ({
    ...REST,
    shot: OWN,
    now: FRAME,
    gaps,
    load: OWN_LOADS.min + i * OWN_LOADS.step,
  })),
);
/** The film, each tenth of a second. */
const FILM_AT: readonly IdleParams[] = Array.from(
  { length: Math.round(scene.duration * 10) + 1 },
  (_, n) => paramsAt(Math.min(n / 10, scene.duration)),
);
const picturesOf = (p: IdleParams): readonly Drawing<string>[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};
const has = ({ surfaces }: Drawing<string>, key: string): boolean =>
  surfaces.some((one) => one.key === key);

/** The picture in milliseconds. A part that is not there is undefined. */
function readIn(picture: Drawing<string>) {
  const frame = boxOf(picture, "time of the disk");
  const msAt = (x: number): number => ((x - frame.left) / (frame.right - frame.left)) * FRAME;
  const partOf = (key: string) => {
    if (!has(picture, key)) {
      return undefined;
    }
    const { left, right, top, bottom } = boxOf(picture, key);
    return { from: msAt(left), to: msAt(right), top, bottom };
  };
  const partsOf = (name: string) => REQUESTS.map((request) => partOf(`${name} ${request}`));
  const line = picture.lines[0]?.points[0]?.[0];
  return {
    disk: partsOf("disk"),
    waits: partsOf("wait"),
    works: partsOf("work"),
    free: partsOf("free"),
    now: line === undefined ? undefined : msAt(line),
    dots: REQUESTS.map((request) => {
      const dot = picture.dots.find(({ key }) => key === `comes ${request}`);
      return dot === undefined ? undefined : msAt(dot.at[0] - dot.radius);
    }),
    waiting: textOf(picture, "waiting"),
    load: textOf(picture, "load"),
  };
}
/** A cut between two pieces of work is this part of the time at most. */
const CUT = 1;

describe("the picture", () => {
  it("shows the waiting and the work of each request at its time, for each choice", () => {
    for (const p of CHOICES) {
      const gaps = GAPS[p.gaps] ?? "even";
      const { pieces, waiting } = ticksAt(gaps, p.load);
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        pieces.forEach(({ comes, starts, ends }, i) => {
          const [wait, work, disk] = [seen.waits[i], seen.works[i], seen.disk[i]];
          expectClose(work?.from ?? -1, starts, 1e-9);
          expectClose(work?.to ?? -1, ends, 1e-9);
          expect(wait === undefined).toBe(starts === comes);
          expectClose(wait?.from ?? comes, comes, 1e-9);
          expectClose(wait?.to ?? starts, starts, 1e-9);
          expectClose(disk?.from ?? -1, starts, 1e-9);
          expect(disk?.to).toBeLessThan(ends);
          expect(disk?.to).toBeGreaterThan(ends - CUT);
        });
        expect(seen.dots.every((dot) => dot === undefined)).toBe(true);
        expect(seen.waiting).toBe(`total wait ${waiting} ms`);
        expect(seen.load).toBe(`load ${p.load}%`);
        expect(textOf(picture, "disk")).toBe("Disk");
        expect(textOf(picture, "requests")).toBe("12 requests");
      }
    }
  });

  it("shows only the time that is over, and a dot for each request that is not there yet", () => {
    let [dots, cut] = [0, 0];
    for (const p of FILM_AT.filter(({ shot }) => shot < shotOf("many") - 1)) {
      const load = FILM.at(p.shot).load;
      const pieces = runOf(FILM.at(p.shot).arrivals, workFor(load));
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        const parts = [...seen.disk, ...seen.waits, ...seen.works].filter(
          (part) => part !== undefined,
        );
        expect(parts.every(({ to }) => to <= p.now + 1e-6)).toBe(true);
        cut += parts.filter(({ to }) => Math.abs(to - p.now) < 1e-6).length;
        pieces.forEach(({ comes, starts, ends }, i) => {
          expect(seen.disk[i] !== undefined || p.now <= starts + 1).toBe(true);
          expect(seen.works[i] !== undefined).toBe(p.now > starts);
          expectClose(seen.works[i]?.to ?? Math.min(p.now, ends), Math.min(p.now, ends), 1e-6);
          expect(seen.waits[i] !== undefined).toBe(starts > comes && p.now > comes);
          if (p.now <= comes) {
            expectClose(seen.dots[i] ?? -1, comes, 1e-9);
            dots++;
          } else if (p.now >= comes + 3) {
            expect(seen.dots[i]).toBeUndefined();
          }
        });
        if (seen.now !== undefined) {
          expectClose(seen.now, p.now, 1e-9);
        }
      }
    }
    expect(dots).toBeGreaterThan(100);
    expect(cut).toBeGreaterThan(100);
  });

  it("draws the time over the disk and the rows, and not over the words between them", () => {
    let seen = 0;
    for (const p of FILM_AT) {
      for (const picture of picturesOf(p)) {
        const words = labelsOf(picture).filter(({ key }) =>
          ["disk", "requests", "load", "waiting"].includes(key),
        );
        for (const { points } of picture.lines) {
          const [[x = 0, from = 0] = [], [, to = 0] = []] = points;
          seen++;
          for (const word of words) {
            const [[left, top], [right, bottom]] = lettersOf(word);
            const isOn = left < x && x < right && from < bottom && top < to;
            expect(isOn, `${word.key} at ${p.now}`).toBe(false);
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(200);
  });

  it("gives each request its own row, with the disk above them", () => {
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        const { works, waits, disk } = readIn(picture);
        works.forEach((work, i) => {
          const before = i === 0 ? disk[0] : works[i - 1];
          expect(work?.top).toBeGreaterThan(before?.bottom ?? 0);
          expectClose(waits[i]?.top ?? work?.top ?? 0, work?.top ?? 1);
        });
      }
    }
  });

  it("names a free place with its milliseconds, and it is really free", () => {
    let seen = 0;
    for (const name of FILM.names) {
      const p = { ...REST, shot: shotOf(name), now: FRAME };
      const free = ticksOf(FILM.at(p.shot).arrivals, workFor(FILM.at(p.shot).load)).free;
      for (const picture of picturesOf(p)) {
        if (!has(picture, "time of the disk")) {
          continue;
        }
        readIn(picture).free.forEach((place, i) => {
          if (place === undefined) {
            return;
          }
          seen++;
          // The place ends directly before the work, with a cut between them.
          const [from, to] = [Math.round(place.from), Math.ceil(place.to - 1e-6)];
          const inside = free.filter((ms) => ms >= from && ms < to);
          expect(inside).toHaveLength(to - from);
          // The place is complete: the disk works before it and after it.
          expect(free.includes(from - 1) || free.includes(to)).toBe(false);
          const label = labelsOf(picture).find(({ key }) => key === `free ${i + 1}`);
          expect(Number.parseInt(textOf(picture, `free ${i + 1}`) ?? "", 10)).toBe(to - from);
          const box = boxOf(picture, `free ${i + 1}`);
          expect(label && lettersOf(label).every((corner) => isIn(corner, box))).toBe(true);
        });
      }
    }
    expect(seen).toBe(2 * 4);
  });

  it("has one color for work and one for waiting", () => {
    const toneOf = { disk: "work", work: "work", wait: "wait", bar: "wait", free: "free" } as const;
    for (const p of [...CHOICES, ...FILM_AT]) {
      for (const picture of picturesOf(p)) {
        for (const { key, tone } of picture.surfaces) {
          const [first = ""] = key.split(" ");
          const wanted =
            key === "time of the disk" ? "empty" : toneOf[first as keyof typeof toneOf];
          expect(tone, key).toBe(wanted);
        }
      }
    }
    // The same two colors as in "Scheduling: who goes first?".
    expect(tones).toMatchObject({ work: "sym-1", wait: "sym-2", answer: "sym-3" });
  });

  it("has each number of the clock at its own time", () => {
    for (const picture of picturesOf({ ...REST, shot: OWN, now: FRAME })) {
      const frame = boxOf(picture, "time of the disk");
      const clock = labelsOf(picture).filter(({ key }) => key.startsWith("clock"));
      expect(clock.map((text) => textOf(picture, text.key))).toEqual([
        "0",
        "60",
        "120",
        "180",
        "240 ms",
      ]);
      clock.forEach((text, i) => {
        const [left, right] = edgesOf(text);
        const at = i === 0 ? left : i === 4 ? right : (left + right) / 2;
        expect((at - frame.left) / (frame.right - frame.left)).toBeCloseTo(i / 4, 6);
      });
    }
  });

  it("makes only the waiting of all requests cream", () => {
    for (const p of [...CHOICES, ...FILM_AT]) {
      for (const picture of picturesOf(p)) {
        const cream = labelsOf(picture).filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        expect(cream.every(({ key }) => key === "waiting")).toBe(true);
        // Only the number is cream, and not the words before it.
        const waiting = labelsOf(picture).find(({ key }) => key === "waiting");
        expect(waiting?.parts.map(({ tone }) => tone) ?? ["text", "answer"]).toEqual([
          "text",
          "answer",
        ]);
      }
    }
  });

  it("draws a bar for each load with its average, all to one scale", () => {
    const p = { ...REST, shot: shotOf("many, 95"), now: FRAME };
    for (const picture of picturesOf(p)) {
      const scales = LOADS.map((load) => {
        const { left, right } = boxOf(picture, `bar ${load}`);
        const average = averageOfLongLine(load);
        expect(textOf(picture, `load ${load}`)).toBe(`load ${load}%`);
        const words = textOf(picture, `average ${load}`) ?? "";
        expect(words).toMatch(/^\d+ ms$/);
        expect(Math.abs(Number.parseInt(words, 10) - average)).toBeLessThan(0.5 + 1e-6);
        return (right - left) / average;
      });
      for (const scale of scales) {
        expect(scale).toBeCloseTo(scales[0] ?? 0, 6);
      }
      // The numbers of the research file. The last one is 180.5, so it goes up.
      expect(LOADS.map((load) => textOf(picture, `average ${load}`))).toEqual([
        "5 ms",
        "32 ms",
        "81 ms",
        "181 ms",
      ]);
      expect(textOf(picture, "many")).toBe("One request waits, on average");
      expect(textOf(picture, "condition")).toBe("one disk, equal work, requests at random times");
    }
    // The bars come one after the other.
    ["many", "many, 80", "many, 90", "many, 95"].forEach((name, i) => {
      const { drawing } = model({ ...REST, shot: shotOf(name), now: FRAME });
      expect(LOADS.filter((load) => has(drawing, `bar ${load}`))).toEqual(LOADS.slice(0, i + 1));
      expect(has(drawing, "time of the disk")).toBe(false);
    });
  });

  it("is the same at the end of the film and at the start of the person", () => {
    expect(paramsAt(0)).toEqual(REST);
    const last = paramsAt(scene.duration);
    expect(last).toMatchObject({ shot: OWN, now: FRAME, load: 50, gaps: GAPS.indexOf("uneven") });
    expect(FILM.at(OWN)).toEqual(ownShot("uneven", 50));
    const keysOf = ({ surfaces, labels, lines, dots }: Drawing<string>) =>
      [surfaces, labels, lines, dots].map((parts) => new Set(parts.map(({ key }) => key)));
    const near = model({ ...last, shot: OWN - 1e-9 }).drawing;
    expect(keysOf(near)).toEqual(keysOf(model(last).drawing));
  });

  it("is in its frame at each moment, with each key once and no text on a text", () => {
    for (const p of [...CHOICES, ...FILM_AT]) {
      const { drawing, tall } = model(p);
      const where = `${p.shot}, ${p.now}`;
      expect(outsideOf(drawing, 84), where).toEqual([]);
      expect(outsideOf(tall, 40), where).toEqual([]);
      expect([drawing, tall].flatMap(doubleKeys), where).toEqual([]);
      expect([drawing, tall].flatMap(textsOnTexts), where).toEqual([]);
    }
  });

  it("has no jump: each part comes and goes slowly", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (t: number) => model(paramsAt(t))[form];
      expect(jumpsOf(pictureAt, scene.duration)).toEqual([]);
    }
  });
});

/** What a person sees at a moment: the picture, and what the slow disk gives for it. */
function stateAt(t: number) {
  const params = paramsAt(t);
  const picture = model(params).drawing;
  const { arrivals, load, bright } = FILM.at(params.shot);
  return {
    now: params.now,
    load,
    seen: has(picture, "time of the disk") ? readIn(picture) : undefined,
    ...ticksOf(arrivals, Math.round(workFor(load))),
    bright: REQUESTS.filter((request) => (bright[request] ?? 0) > 0.5),
    gaps: GAPS.find((name) => ARRIVALS[name].every((comes, i) => comes === arrivals[i])),
    bars: LOADS.filter((one) => has(picture, `bar ${one}`)),
  };
}
type State = ReturnType<typeof stateAt>;
const workIn = ({ pieces }: State) => pieces.map(({ starts, ends }) => ends - starts);
/** The bright requests, with their times and their waiting. */
const brightIn = ({ bright, pieces, waits }: State) =>
  bright.map((request) => ({ ...pieces[request - 1], waits: waits[request - 1] }));

/** The film: each sentence, and what must be true when it ends. `from`: also when it starts to show. */
const STORY: readonly (readonly [
  caption: string,
  isTrue: (end: State, from: State) => readonly boolean[],
])[] = [
  ["Twelve requests come to one disk.", ({ pieces, now }) => [pieces.length === 12, now === 0]],
  ["Each one needs the disk for 10 ms.", (end) => [workIn(end).every((work) => work === 10)]],
  [
    "One comes every 20 ms.",
    ({ pieces, gaps }) => [gaps === "even", pieces.every(({ comes }, i) => comes === 20 * i)],
  ],
  [
    "The disk is busy half of the time.",
    (end) => [
      sum(workIn(end)) === FRAME / 2,
      end.now === FRAME,
      end.seen?.load === "load 50%",
      end.gaps === "even",
    ],
  ],
  [
    "And nobody waits.",
    ({ waiting, seen, gaps }) => [
      waiting === 0,
      seen?.waiting === "total wait 0 ms",
      gaps === "even",
    ],
  ],

  ["Now the gaps are uneven.", ({ gaps, now }) => [gaps === "uneven", now === 0]],
  [
    "But the disk has the same work.",
    (end) => [end.seen?.load === "load 50%", sum(workIn(end)) === FRAME / 2],
  ],
  ["Does a request wait now?", ({ now, gaps }) => [now === 0, gaps === "uneven"]],
  // Until the free time, nobody waits. So the first waiting comes with the rush.
  ["Let the time run.", ({ now, waits }) => [now > 40, sum(waits.slice(0, 4)) === 0]],
  [
    "Here, the disk is free for 25 ms.",
    ({ now, free, seen }, from) => [
      from.now >= 45,
      now === 70,
      free.filter((ms) => ms >= 45 && ms < 70).length === 25,
      seen?.free.filter(Boolean).length === 1,
    ],
  ],
  [
    "Four come in a rush, within 15 ms.",
    (end) => {
      const come = brightIn(end).map(({ comes = 0 }) => comes);
      return [come.length === 4, come[0] === 70, come[3] === 85, end.now >= 85];
    },
  ],
  [
    "The fourth of them waits 15 ms.",
    (end) => {
      const [fourth, ...others] = brightIn(end);
      return [fourth?.waits === 15, others.length === 0, fourth?.comes === 85, end.now > 100];
    },
  ],
  [
    "But free time cannot be saved.",
    ({ seen, waits }) => [seen?.free.filter(Boolean).length === 1, sum(waits.slice(4, 8)) === 30],
  ],
  [
    "The disk had no work at that time.",
    ({ pieces }) => [pieces.every(({ starts, ends }) => ends <= 45 || starts >= 70)],
  ],
  [
    "Together, the twelve wait 30 ms.",
    ({ waiting, now, seen, bright }) => [
      waiting === 30,
      now === FRAME,
      seen?.waiting === "total wait 30 ms",
      bright.length === COUNT,
    ],
  ],

  ["What if each one needs 18 ms?", ({ load, gaps }) => [load === 50, gaps === "uneven"]],
  ["The disk would be 90% busy.", ({ load }) => [load === 50, (12 * 18) / FRAME === 0.9]],
  ["How much longer is the waiting?", ({ load }) => [load === 50]],
  ["Let us see.", ({ load }) => [load === 50]],
  [
    "The free places get smaller.",
    ({ load, free }) => [
      load === 70,
      free.length < ticksAt("uneven", 50).free.length,
      free.length > 0,
    ],
  ],
  [
    "One rush runs into the next one.",
    // The fifth request waits now, because the first four are not done.
    ({ load, waits }) => [load === 90, (waits[4] ?? 0) > 0],
  ],
  [
    "The waiting is 7.9 times as long.",
    (end) => [
      (end.waiting / ticksAt("uneven", 50).waiting).toFixed(1) === "7.9",
      workIn(end).every((work) => work === 18),
    ],
  ],
  [
    "With even gaps, still nobody waits.",
    ({ gaps, load, waiting }) => [gaps === "even", load === 90, waiting === 0],
  ],
  [
    "High load alone makes no waits.",
    ({ load, waiting, pieces }) => [load === 90, waiting === 0, pieces.length === 12],
  ],
  // Two tests of the disk have both cases: other gaps, and other work.
  [
    "Uneven gaps or work make them.",
    ({ load, gaps }) => [gaps === "even", ticksAt("uneven", load).waiting > 0],
  ],

  ["Back to the uneven gaps.", ({ gaps, load }) => [gaps === "uneven", load === 90]],
  [
    "238 ms for 12 is about 20 ms each.",
    ({ gaps, load, waiting, seen }, from) => [
      gaps === "uneven",
      load === 90,
      waiting === 238,
      Math.round(waiting / COUNT) === 20,
      seen?.waiting === "total wait 238 ms",
      from.seen?.waiting === "total wait 238 ms",
    ],
  ],
  ["But twelve requests are few.", ({ seen }) => [seen?.works.length === 12]],
  ["Now thousands come at random.", ({ bars }) => [bars.join() === "50,80"]],
  // No new bar comes with this sentence.
  [
    "Then some rushes are much longer.",
    ({ bars }, from) => [bars.join() === "50,80", from.bars.join() === "50,80"],
  ],
  [
    "At 90%, one waits 81 ms, not 20.",
    ({ bars }) => [bars.join() === "50,80,90", Math.round(averageOfLongLine(90)) === 81],
  ],
  [
    "At 95%, it is more than double.",
    ({ bars }) => [
      bars.join() === "50,80,90,95",
      averageOfLongLine(95) > 2 * averageOfLongLine(90),
    ],
  ],
  [
    "Near 100%, it grows without limit.",
    // Half of the free time gives more than two times the waiting, again and again.
    () =>
      Array.from({ length: 24 }, (_, n) => 10 / 2 ** n).map(
        (free) => averageInLongLine(100 - free / 2) > 2 * averageInLongLine(100 - free),
      ),
  ],
  ["So a fast answer needs free time.", ({ bars }) => [bars.length === 4]],
  [
    "Next, you change load and gaps.",
    ({ load, gaps, now }) => [load === 50, gaps === "uneven", now === FRAME],
  ],
  ["At 50%, they wait 30 ms together.", ({ load, waiting }) => [load === 50, waiting === 30]],
];

describe("the words", () => {
  it("are the sentences of the story, and each one is true for its picture", () => {
    const all = scene.steps.flatMap(({ id }) => captionsOf(scene, id));
    expect(all).toEqual(STORY.map(([caption]) => caption));
    // The first moment at which a sentence shows well, and its last moment.
    const [starts, ends] = [new Map<string, number>(), new Map<string, number>()];
    for (let n = 0; n < scene.duration * 20; n++) {
      const { caption, change } = scene.frame(n / 20, {});
      ends.set(caption, n / 20);
      if (!starts.has(caption) && change.comes * change.goes > 0.5) {
        starts.set(caption, n / 20);
      }
    }
    for (const [caption, isTrue] of STORY) {
      const [end, from] = [ends, starts].map((times) => stateAt(times.get(caption) ?? -1));
      if (end === undefined || from === undefined) {
        throw new Error(caption);
      }
      const checks = isTrue(end, from);
      expect(checks, caption).toEqual(checks.map(() => true));
    }
  });

  it("count the twelve requests only when all of them are bright", () => {
    const counted = Array.from({ length: scene.duration * 20 }, (_, n) => n / 20)
      .filter((t) => scene.frame(t, {}).caption === "Together, the twelve wait 30 ms.")
      .map(stateAt)
      .filter(({ now }) => now > 111);
    expect(counted.length).toBeGreaterThan(20);
    for (const { bright } of counted) {
      expect(bright).toHaveLength(COUNT);
    }
  });

  it("show the bar of 90% when they compare it with the twelve requests", () => {
    const { drawing } = model({ ...REST, shot: shotOf("many, 90"), now: FRAME });
    const { left, right } = boxOf(drawing, "bar 90");
    const bar = boxOf(drawing, "bar 50");
    const twelve = ticksAt("uneven", 90).waiting / COUNT;
    // The bar of 50% has the length for 5 ms.
    expect((right - left) / ((bar.right - bar.left) / 5)).toBeGreaterThan(3 * twelve);
  });

  it("reply to each answer of the person", () => {
    const said = (id: string, key: string, count: number) =>
      Array.from({ length: count + 1 }, (_, answer) =>
        captionsOf(scene, id, answer === 0 ? {} : { [key]: answer }).find((words) =>
          /^(You said|Let us see|Let the time)/.test(words),
        ),
      );
    expect(said("uneven", "waits", 2)).toEqual([
      "Let the time run.",
      "You said no. Let the time run.",
      "You said yes. Let the time run.",
    ]);
    expect(said("busier", "longer", LONGER.length)).toEqual([
      "Let us see.",
      "You said: about 2 times.",
      "You said: about 3 times.",
      "You said: more than 5 times.",
    ]);
  });

  it("are on the button that sets their value", () => {
    const wordsOn = (key: string): readonly string[] => {
      const control = scene.controls.find((one) => one.key === key);
      return control !== undefined && "options" in control ? (control.options ?? []) : [];
    };
    // The first button is for 1, because 0 is no answer.
    expect(wordsOn("waits")).toEqual(["No", "Yes"]);
    expect([1, 2].map((waits) => model({ ...REST, waits }).waits)).toEqual(["no", "yes"]);
    expect(wordsOn("longer").map((_, i) => model({ ...REST, longer: i + 1 }).longer)).toEqual(
      wordsOn("longer"),
    );
    expect(wordsOn("gaps").map((words) => words.toLowerCase())).toEqual(GAPS);
  });

  it("are true for each choice of the person", () => {
    const least = ticksAt("uneven", 50).waiting;
    for (const p of CHOICES) {
      const gaps = GAPS[p.gaps] ?? "even";
      const { waiting, longest } = ticksAt(gaps, p.load);
      const { caption } = scene.frame(scene.duration, { load: p.load, gaps: p.gaps });
      const words = {
        even: `Even gaps: nobody waits at ${p.load}%.`,
        uneven:
          p.load === 50
            ? `At 50%, they wait ${waiting} ms together.`
            : `It is ${(waiting / least).toFixed(1)} times as long as at 50%.`,
        "all at once": `All at once: the last waits ${longest} ms.`,
      }[gaps];
      expect(caption).toBe(words);
      if (gaps === "even") {
        expect(waiting).toBe(0);
      }
      if (gaps === "all at once") {
        // The last one waits for the work of all others.
        expect(longest).toBe(11 * (p.load / 5));
      }
    }
  });

  it("have a load of the slider, also if a link gives another one", () => {
    for (const [load, own] of [
      [52, 50],
      [53, 55],
      [94, 95],
    ] as const) {
      const [near, wanted] = [load, own].map((one) =>
        scene.frame(scene.duration, { load: one, gaps: GAPS.indexOf("all at once") }),
      );
      expect(near?.caption).toBe(wanted?.caption);
      expect(near?.caption).toMatch(/waits \d+ ms/);
      expect(model({ ...REST, shot: OWN, now: FRAME, load })).toEqual(
        model({ ...REST, shot: OWN, now: FRAME, load: own }),
      );
    }
  });

  it("answer each choice at each moment of the last step", () => {
    const { start, end } = scene.steps.at(-1) ?? { start: 0, end: 0 };
    for (const { load, gaps } of CHOICES) {
      const last = scene.frame(scene.duration, { load, gaps });
      for (let t = start; t < end; t += 1) {
        const { caption, params } = scene.frame(t, { load, gaps });
        expect([caption, params]).toEqual([last.caption, last.params]);
      }
    }
  });
});
