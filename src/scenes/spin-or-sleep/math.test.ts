import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import {
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type SpinParams, type Tone } from "./math";
import { FILM, NOTES, shotOf } from "./math/film";
import { TALL, WIDE, xOf } from "./math/form";
import {
  adaOn,
  benOn,
  CHANGE,
  END,
  freeAt,
  LIMITS,
  LONGEST,
  lostIn,
  oneCpu,
  type Piece,
  PRICE,
  SHORTEST,
  START,
  TURN,
  WAYS,
  type Way,
} from "./math/run";
import { scene } from "./scene";

/** What is on a CPU at a time, from the pieces. */
const atIn = (pieces: readonly Piece[], time: number): string | null => {
  const own = pieces.find(({ from, to }) => from <= time && time < to);
  return own === undefined ? null : `${own.who} ${own.does}`;
};
const everyMs = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

/**
 * The other way: a machine that looks at the CPU of Ben one time in each millisecond, and does not
 * know how long Ada needs.
 */
function machine(need: number, limit: number): readonly (string | null)[] {
  let state: "spins" | "goes to sleep" | "asleep" | "wakes up" | "in" | "out" = "spins";
  let since = 0;
  return everyMs(0, END).map((now) => {
    const isFree = now >= need;
    const change = (next: typeof state) => {
      state = next;
      since = now;
    };
    if (state === "in" && now - since === 2) {
      change("out");
    }
    if (state === "wakes up" && now - since === 2) {
      change("in");
    }
    if (state === "goes to sleep" && now - since === 2) {
      change("asleep");
    }
    if (state === "asleep" && isFree) {
      change("wakes up");
    }
    if (state === "spins") {
      if (isFree) {
        change("in");
      } else if (now >= limit) {
        change("goes to sleep");
      }
    }
    return {
      spins: "Ben spins",
      "goes to sleep": "kernel sleep",
      asleep: "music music",
      "wakes up": "kernel wake",
      in: "Ben lock",
      out: null,
    }[state];
  });
}

/**
 * The other way for one CPU: the kernel gives the CPU to the next one, and stops this one after ten
 * milliseconds. Ada has the lock until Ada worked for two milliseconds more.
 */
function oneMachine(own: "spin" | "sleep"): readonly string[] {
  let [holds, on, left, next, reason] = [2, "kernel", 2, "Ben", "timer"];
  return everyMs(0, END).map(() => {
    if (left === 0) {
      if (on !== "kernel") {
        [on, left, reason] = ["kernel", 2, "timer"];
      } else if (next === "Ben" && own === "sleep") {
        // Ben sees at once that the lock is not free, and goes to sleep.
        [left, next, reason] = [2, "Ada", "sleep"];
      } else {
        [on, next, left] = [next, next === "Ada" ? "Ben" : "Ada", 10];
      }
    }
    left -= 1;
    if (on === "kernel") {
      return `kernel ${reason}`;
    }
    if (on === "Ben") {
      return "Ben spins";
    }
    holds -= 1;
    return holds >= 0 ? "Ada lock" : "Ada on";
  });
}

const need = fc.integer({ min: SHORTEST, max: LONGEST });
const way = fc.constantFrom(...WAYS);

describe("the ways to wait", () => {
  test.prop([
    need,
    fc.oneof(fc.integer({ min: 0, max: 14 }), fc.constant(Number.POSITIVE_INFINITY)),
  ])("are the same as in a machine that does not know the time of Ada", (n, limit) => {
    const pieces = benOn(n, limit);
    expect(everyMs(0, END).map((time) => atIn(pieces, time))).toEqual(machine(n, limit));
  });

  test.prop([between(SHORTEST, LONGEST), way])("fill the time without a gap", (n, own) => {
    const pieces = benOn(n, LIMITS[own]);
    expect(pieces[0]?.from).toBe(0);
    for (const [i, { from, to }] of pieces.entries()) {
      expect(to).toBeGreaterThan(from);
      expect(pieces[i + 1]?.from ?? to).toBe(to);
    }
    // Never two people with the lock.
    expect(pieces.find(({ does }) => does === "lock")?.from ?? END).toBeGreaterThanOrEqual(n);
  });

  test.prop([need])("cost the wait for a spin, and a fixed price for a sleep", (n) => {
    expect(lostIn(benOn(n, LIMITS.spin), END)).toBe(n);
    expect(lostIn(benOn(n, LIMITS.sleep), END)).toBe(PRICE);
  });

  /** The price of a wait of any length, if a spin has a limit. */
  const costOf = (n: number, limit: number) => (n <= limit ? n : limit + PRICE);

  test.prop([need, way])("cost the same as in this formula", (n, own) => {
    expect(lostIn(benOn(n, LIMITS[own]), END)).toBe(costOf(n, LIMITS[own]));
  });

  test.prop([need])("never cost more than two times the best, if Ben first spins", (n) => {
    const [spin, sleep, both] = WAYS.map((own) => lostIn(benOn(n, LIMITS[own]), END));
    expect(both).toBeLessThanOrEqual(2 * Math.min(spin ?? 0, sleep ?? 0));
  });

  test.prop([between(0.1, 3.9), between(4.1, 100)])(
    "can cost more than that with a shorter or a longer spin, for some time of Ada",
    (shorter, longer) => {
      for (const limit of [shorter, longer]) {
        const n = limit + 1e-6;
        expect(costOf(n, limit)).toBeGreaterThan(2 * Math.min(n, PRICE));
      }
      expect(costOf(longer, PRICE)).toBeLessThanOrEqual(2 * Math.min(longer, PRICE));
    },
  );
});

describe("one CPU", () => {
  const runs = { spin: oneCpu("spin"), sleep: oneCpu("sleep") };

  it("runs as a machine does that gives the CPU from one to the next", () => {
    for (const own of ["spin", "sleep"] as const) {
      expect(everyMs(0, END).map((time) => atIn(runs[own], time))).toEqual(oneMachine(own));
    }
  });

  it("has one piece at each time", () => {
    for (const pieces of Object.values(runs)) {
      expect(pieces[0]?.from).toBe(START);
      expect(pieces.at(-1)?.to).toBe(END);
      for (const [i, { to }] of pieces.entries()) {
        expect(pieces[i + 1]?.from ?? to).toBe(to);
      }
    }
  });

  it("frees the lock later by a full turn if Ben spins", () => {
    // Ada works for the same time with the lock in both runs.
    const own = (pieces: readonly Piece[]) =>
      pieces
        .filter(({ who, does }) => who === "Ada" && does === "lock")
        .reduce((sum, { from, to }) => sum + to - from, 0);
    expect(own(runs.spin)).toBe(own(runs.sleep));
    expect(freeAt(runs.spin) - freeAt(runs.sleep)).toBe(TURN);
    // The timer comes after the same time for each person.
    const { from, to } = runs.spin.find(({ does }) => does === "spins") ?? { from: 0, to: 0 };
    expect(to - from).toBe(TURN);
    const timer = runs.sleep.findLast(({ does }) => does === "timer")?.from ?? 0;
    expect(timer - (runs.sleep.findLast(({ does }) => does === "lock")?.from ?? 0)).toBe(TURN);
  });
});

type Picture = Drawing<Tone>;
/** The tone of a text. */
function toneOf(picture: Picture, key: string): Tone | undefined {
  const paint = labelsOf(picture).find((text) => text.key === key)?.parts[0]?.tone;
  return typeof paint === "object" ? (paint.k > 0.5 ? paint.to : paint.from) : paint;
}
const formsOf = (p: SpinParams) =>
  [
    [WIDE, model(p).drawing],
    [TALL, model(p).tall],
  ] as const;
const atTime = (t: number) => scene.frame(t, {}).params as unknown as SpinParams;
/** The scene as it plays, in small steps. */
const PLAYED = Array.from({ length: Math.floor(scene.duration / 0.05) }, (_, i) => {
  const t = i * 0.05;
  const { params, caption } = scene.frame(t, {});
  return { t, caption, params: params as unknown as SpinParams };
});
const moment = fc.constantFrom(...PLAYED).map(({ params }) => params);
const TRY: SpinParams = { shot: shotOf("own"), now: END, need: 5, start: 0 };
const tried = need.map((own): SpinParams => ({ ...TRY, need: own }));
const params = fc.oneof({ weight: 3, arbitrary: moment }, { weight: 1, arbitrary: tried });

describe("the picture", () => {
  /** The pieces that a row must have. */
  const piecesOf = (p: SpinParams, row: string): readonly Piece[] =>
    row === "Ada"
      ? adaOn(p.need)
      : row === "one spin" || row === "one sleep"
        ? oneCpu(row === "one spin" ? "spin" : "sleep")
        : benOn(p.need, LIMITS[row as Way]);
  const ROWS = ["Ada", ...WAYS, "one spin", "one sleep"];
  /** A shorter piece than this has no outline. */
  const SHORT = 1e-9;

  test.prop([params, fc.constantFrom(...ROWS)])(
    "draws each piece from its start to its end, and not after now",
    (p, row) => {
      const { tried: ben, works } = FILM.at(p.shot);
      for (const [form, picture] of formsOf(p)) {
        const drawn = picture.surfaces.filter(
          ({ key }) => /^\w+ \d+$/.test(key.slice(row.length + 1)) && key.startsWith(`${row} `),
        );
        const pieces = piecesOf(p, row).filter(({ from }) => p.now - from > SHORT);
        const shown = strengthOf(picture, `${row} ground`) * (row === "Ada" ? works : ben);
        if (shown < 0.01) {
          continue;
        }
        expect(drawn.map(({ key }) => key.slice(row.length + 1).split(" ")[0])).toEqual(
          pieces.map(({ does }) => does),
        );
        for (const [i, { who, does, from, to }] of pieces.entries()) {
          const xs = drawn[i]?.outline.map(([x]) => x) ?? [];
          expectClose(Math.min(...xs), xOf(form, from));
          expectClose(Math.max(...xs), xOf(form, Math.min(to, p.now)));
          // Among the two people, only the one who works with the lock is bright.
          expect(drawn[i]?.tone).toBe(who);
          if (who === "Ada" || who === "Ben") {
            expect(drawn[i]?.light).toBe(does === "lock" ? 1 : 0);
          }
        }
      }
    },
  );

  it("has an outline for each piece, also a moment after its start", () => {
    // The film can have such a time at the start of a motion.
    for (const now of [0, 6e-16, 1e-12, 1e-6, 2, 2 + 1e-12]) {
      for (const [, picture] of formsOf({ ...TRY, shot: shotOf("Ben spins"), now })) {
        const empty = picture.surfaces.filter(({ outline }) => outline.length < 3);
        expect([now, empty.map(({ key }) => key)]).toEqual([now, []]);
      }
    }
  });

  it("names the person in each piece if there is only one CPU", () => {
    const { drawing } = model({ ...TRY, shot: shotOf("free soon") });
    const words = (row: string) =>
      piecesOf(TRY, row).map(({ does }, i, all) => {
        const again = all.slice(0, i).filter((other) => other.does === does).length;
        return textOf(drawing, `${row} ${does} ${again} word`);
      });
    expect(words("one spin")).toEqual(["Ada", "timer", "Ben spins", "timer", "Ada"]);
    expect(words("one sleep")).toEqual(["Ada", "timer", "sleep", "Ada", "Ada", "timer"]);
  });

  test.prop([tried])("says what each way loses", (p) => {
    for (const [, picture] of formsOf(p)) {
      expect(textOf(picture, "Ada sum")).toBe(`${p.need} ms`);
      for (const own of WAYS) {
        const lost = machine(p.need, LIMITS[own]).filter(
          (what) => what === "Ben spins" || what?.startsWith("kernel"),
        ).length;
        expect(textOf(picture, `${own} sum`)).toBe(`${lost} ms`);
      }
    }
  });

  test.prop([tried])("marks the smallest loss", (p) => {
    const { drawing, lost } = model(p);
    const least = Math.min(...Object.values(lost));
    for (const own of WAYS) {
      expect(toneOf(drawing, `${own} sum`)).toBe(lost[own] === least ? "text" : "muted");
    }
  });

  it("has room for the word of each piece at rest", () => {
    for (const n of everyMs(SHORTEST, LONGEST + 1)) {
      for (const [, picture] of formsOf({ ...TRY, need: n })) {
        for (const own of WAYS) {
          for (const { does, from, to } of benOn(n, LIMITS[own])) {
            const word = labelsOf(picture).find(({ key }) => key === `${own} ${does} 0 word`);
            expect([n, own, does, to - from < 2 || word?.strength === 1]).toEqual([
              n,
              own,
              does,
              true,
            ]);
          }
        }
      }
    }
  });

  it("has nothing that comes or goes at once, as it plays", () => {
    const EVERY = 4;
    const pictureAt = (place: number) => model(atTime(place * EVERY)).drawing;
    expect(jumpsOf(pictureAt, (scene.duration - 0.01) / EVERY, "lines too")).toEqual([]);
  });

  it("goes back in time only while nobody can see it", () => {
    for (const [i, { params: next }] of PLAYED.entries()) {
      const before = PLAYED[i - 1]?.params ?? next;
      if (next.now < before.now - 1e-9) {
        const { surfaces } = model(next).drawing;
        const { surfaces: old } = model(before).drawing;
        // Only the empty rows, and the time that Ada needs.
        expect(
          [...old, ...surfaces].filter(({ key, strength }) => /\d$/.test(key) && strength > 0.02),
        ).toEqual([]);
      }
    }
  });

  it("has a line at the time when Ada lets go, and no line on a word", () => {
    const one = { ...TRY, shot: shotOf("free soon") };
    const states = [one, ...everyMs(SHORTEST, LONGEST + 1).map((n) => ({ ...TRY, need: n }))];
    for (const p of states) {
      for (const [form, { lines, labels }] of formsOf(p)) {
        const rowsNow = p === one ? ["one spin", "one sleep"] : ["Ada", ...WAYS];
        for (const row of rowsNow) {
          const own = lines.filter(({ key }) => key.startsWith(`free ${row} `));
          // Ben gets the lock at once after a spin: the line is between two pieces, and it is whole.
          const isWhole = own.filter(({ strength }) => strength > 0.99).length === 3;
          expect(row === "Ada" ? own.length === 1 : isWhole || row !== "spin").toBe(true);
          for (const { points, strength } of own) {
            const [[x, from], [end, to]] = [points[0] ?? [0, 0], points[1] ?? [0, 0]];
            const free = p === one ? { "one spin": 16, "one sleep": 6 }[row] : p.need;
            expectClose(x, xOf(form, free ?? 0));
            expectClose(end, x);
            const under = labels
              .filter(({ key }) => / (word|name|small)$/.test(key))
              .filter((text) => {
                const [[left, top], [right, bottom]] = lettersOf(text);
                return left < x && x < right && from < bottom && top < to;
              });
            expect(under.length === 0 || strength < 0.01).toBe(true);
          }
        }
      }
    }
  });

  test.prop([moment])(
    "does not show the line before Ada lets go, or a time that nobody knows",
    (p) => {
      const { drawing } = model(p);
      const { one, known } = FILM.at(p.shot);
      const heights = drawing.lines.map(
        ({ points }) => (points[1]?.[1] ?? 0) - (points[0]?.[1] ?? 0),
      );
      if (p.now < p.need - 0.5 && one === 0) {
        expect(Math.max(0, ...heights)).toBeLessThan(1e-9);
      }
      expect(strengthOf(drawing, "Ada needs")).toBeCloseTo(
        known * strengthOf(drawing, "Ada ground"),
        5,
      );
    },
  );

  test.prop([between(SHORTEST, LONGEST)])(
    "moves without a jump while the time of Ada changes",
    (n) => {
      const widths = (own: number) =>
        new Map(
          model({ ...TRY, need: own }).drawing.surfaces.map(({ key, outline }) => {
            const xs = outline.map(([x]) => x);
            return [key, Math.max(...xs) - Math.min(...xs)] as const;
          }),
        );
      const [before, after] = [widths(n), widths(n + 1e-4)];
      for (const key of new Set([...before.keys(), ...after.keys()])) {
        expect(Math.abs((before.get(key) ?? 0) - (after.get(key) ?? 0))).toBeLessThan(0.1);
      }
    },
  );

  const expectInOrder = (p: SpinParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["start", "button"])).toEqual([]);
    }
  };

  it("stays inside of its edges, and no text lies on another one, as it plays", () => {
    for (const [i, { params: own }] of PLAYED.entries()) {
      if (i % 3 === 0) {
        expectInOrder(own);
      }
    }
  });

  test.prop([tried])("stays inside of its edges for each choice of the person", expectInOrder);

  test.prop([params])("says the same words in both forms", (p) => {
    // A note has two lines on a phone. A word of a short piece needs room for it.
    const wordsIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ key, strength = 1 }) => strength > 0.99 && !key.endsWith(" word"))
        .map(({ parts }) => parts.map(({ text }) => text).join(""))
        .join(" ");
    expect(wordsIn(model(p).tall)).toBe(wordsIn(model(p).drawing));
  });
});

describe("the words", () => {
  /** The last moment of each caption. */
  const last = new Map<string, number>();
  for (const { t, caption } of PLAYED) {
    last.set(caption, t);
  }
  const at = (words: string): SpinParams => {
    const t = last.get(words);
    if (t === undefined) {
      throw new Error(`No caption "${words}".`);
    }
    return atTime(t);
  };
  const lostAt = (words: string, own: Way) => {
    const { need: n, now } = at(words);
    return lostIn(benOn(n, LIMITS[own]), now);
  };

  it("say the numbers of the first two steps", () => {
    expect(at("Ada has a lock, for 2 ms more.").need).toBe(2);
    const goesIn = "Ada lets go. Ben is in at once.";
    expect(atIn(benOn(2, LIMITS.spin), 2)).toBe("Ben lock");
    expect(at(goesIn).now).toBeGreaterThan(2);
    expect(freeAt(adaOn(2))).toBe(2);
    expect(lostAt("So CPU 2 lost only 2 ms.", "spin")).toBe(2);
    expect(lostAt("To fall asleep and wake up: 4 ms.", "sleep")).toBe(4);
    const wins = "For a short wait, the spin wins.";
    expect(lostAt(wins, "spin")).toBeLessThan(lostAt(wins, "sleep"));
    expect(NOTES.real[0]).toBe(`To sleep or wake takes ${CHANGE} ms.`);
  });

  it("say the numbers of the long wait", () => {
    expect(at("Now Ada needs 10 ms more.").need).toBe(10);
    expect(at("Should Ben spin, or sleep?").now).toBe(0);
    expect(lostAt("Sleep: it costs only 4 ms again.", "sleep")).toBe(4);
    const later = benOn(10, LIMITS.sleep);
    const music = later.find(({ does }) => does === "music") ?? { from: 0, to: 0 };
    const goesIn = (own: Way) =>
      benOn(10, LIMITS[own]).find(({ does }) => does === "lock")?.from ?? 0;
    expect(NOTES.later).toEqual([
      `Ben goes in ${goesIn("sleep") - goesIn("spin")} ms later,`,
      `but the music got ${music.to - music.from} ms.`,
    ]);
    const cost = "A spin costs as much as the wait.";
    expect(lostAt(cost, "spin")).toBe(at(cost).need);
  });

  it("ask how long Ada needs while the picture does not show it", () => {
    const asks = ["But how long will Ada need?", "First spin for 4 ms, then sleep."];
    const moments = PLAYED.filter(({ caption }) => asks.includes(caption));
    expect(moments.length).toBeGreaterThan(20);
    for (const { params: p } of moments) {
      expect(strengthOf(model(p).drawing, "Ada needs")).toBe(0);
    }
  });

  test.prop([between(SHORTEST, LONGEST)])("have the numbers of the picture", (n) => {
    const { caption } = scene.frame(scene.duration - 0.001, { need: n });
    const { drawing } = model({ ...TRY, need: n });
    const sums = WAYS.map((own) => textOf(drawing, `${own} sum`));
    const [said] = /\d.* ms/.exec(caption) ?? [];
    expect(said === undefined || sums.includes(said)).toBe(true);
  });

  it("answer the person", () => {
    const t = last.get("Sleep: it costs only 4 ms again.") ?? 0;
    expect([0, 1, 2].map((start) => scene.frame(t, start === 0 ? {} : { start }).caption)).toEqual([
      "Sleep: it costs only 4 ms again.",
      "No, sleep: it costs 4 ms again.",
      "Sleep: it costs only 4 ms again.",
    ]);
  });

  it("say what happens with one CPU", () => {
    const stopped = at("Ada has the lock, but not the CPU.").now;
    expect(atIn(oneCpu("spin"), stopped)).toBe("Ben spins");
    expect(stopped).toBeLessThan(freeAt(oneCpu("spin")));
    const spins = "Ben spins, so Ada cannot let go.";
    expect(at(spins).now).toBe(CHANGE + TURN);
    const { drawing } = model(at("If Ben sleeps, Ada can go on."));
    expect([textOf(drawing, "one spin sum"), textOf(drawing, "one sleep sum")]).toEqual([
      "16 ms",
      "6 ms",
    ]);
    // The sooner one is marked.
    expect([toneOf(drawing, "one spin sum"), toneOf(drawing, "one sleep sum")]).toEqual([
      "muted",
      "text",
    ]);
    const turn = oneCpu("spin").find(({ does }) => does === "spins") ?? { from: 0, to: 0 };
    expect("Ben spins for a full turn: 10 ms.").toContain(` ${turn.to - turn.from} ms`);
    const late = at("Ben spins for a full turn: 10 ms.");
    expect(textOf(model(late).drawing, "one spin sum")).toBe(`${freeAt(oneCpu("spin"))} ms`);
    // The timer comes while Ada still needs some time.
    const after = oneCpu("sleep").findLast(({ does }) => does === "lock") ?? { from: 0, to: 0 };
    expect(NOTES.stopped[1]).toBe(`${after.to - after.from} ms too early.`);
  });

  it("say what the third way costs", () => {
    expect(at("First spin for 4 ms, then sleep.").now).toBeGreaterThan(PRICE);
    expect(LIMITS.both).toBe(4);
    expect(NOTES.price).toEqual([
      `${LIMITS.sleep + PRICE} ms: as much as`,
      "to sleep and to wake up.",
    ]);
    const sum = at("Spin, sleep and wake cost 8 ms.");
    expect(lostIn(benOn(sum.need, LIMITS.both), sum.now)).toBe(8);
    // Ada lets go while Ben already falls asleep.
    expect(atIn(benOn(sum.need, LIMITS.both), sum.need)).toBe("kernel sleep");
    const short = "A short wait costs only the spin.";
    expect(lostAt(short, "both")).toBe(at(short).need);
    const alone = "Here, the spin alone costs 10 ms.";
    expect([lostAt(alone, "spin"), lostAt(alone, "both")]).toEqual([10, 8]);
    const twice = "It costs at most 2 times the best.";
    const best = Math.min(lostAt(twice, "spin"), lostAt(twice, "sleep"));
    expect(lostAt(twice, "both")).toBe(2 * best);
    expect(NOTES.future[0]).toBe(`The best costs ${best} ms,`);
  });

  test.prop([need])("say in the last step what is best", (n) => {
    const { caption } = scene.frame(scene.duration - 0.001, { need: n });
    const spin = machine(n, LIMITS.spin).filter((what) => what === "Ben spins").length;
    const expected =
      n === 5
        ? "Give Ada less time, or more."
        : spin === 4
          ? "Here, all cost the same: 4 ms."
          : spin < 4
            ? `Here it is best to spin: ${spin} ms.`
            : "Here it is best to sleep: 4 ms.";
    expect(caption).toBe(expected);
  });
});

describe("a click", () => {
  test.prop([tried])("gives Ada one millisecond less or more", (p) => {
    for (const [, { areas }] of formsOf(p)) {
      expect(areas.map(({ label, set }) => [label, set])).toEqual([
        ...(p.need > SHORTEST ? [["1 ms less", { need: p.need - 1 }]] : []),
        ...(p.need < LONGEST ? [["1 ms more", { need: p.need + 1 }]] : []),
      ]);
    }
  });

  it("has its places as soon as a person can come to the last step", () => {
    const { start } = scene.steps.find(({ id }) => id === "try") ?? { start: 0 };
    const { controls } = scene.frame(start, {});
    expect(controls.length > 0).toBe(model(atTime(start)).drawing.areas.length > 0);
  });

  it("has a place only at the question and in the last step", () => {
    for (let shot = 0; shot < shotOf("own"); shot += 0.25) {
      const labels = model({ ...TRY, shot }).drawing.areas.map(({ label }) => label);
      expect(labels).toEqual(shot === shotOf("ask") ? ["Spin", "Sleep"] : []);
    }
  });
});
