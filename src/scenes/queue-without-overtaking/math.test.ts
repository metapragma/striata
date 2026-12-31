import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Label, Surface } from "../../math/drawing";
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
import { model, type QueueParams, type Tone } from "./math";
import { ANSWERS } from "./math/draw";
import { FILM, shotOf } from "./math/film";
import { END, type Longs, PEOPLE, type Person, READERS, visitsOf } from "./math/visits";
import { scene } from "./scene";
import { tones } from "./symbols";

/**
 * A second way to calculate: a lock that runs minute by minute. A person who comes goes to the end
 * of the line. Then each person in the line asks: may I start? With the rule, the first person who
 * may not start stops all others in the line.
 */
interface Guest {
  readonly name: Person;
  readonly comes: number;
  readonly needs: number;
  readonly writes: boolean;
}
type Times = Readonly<Record<string, readonly [starts: number, ends: number]>>;
function run(guests: readonly Guest[], rule: boolean): Times {
  const line: Guest[] = [];
  let inside: { readonly guest: Guest; readonly ends: number }[] = [];
  const times: Record<string, readonly [number, number]> = {};
  for (let now = 0; now <= 60; now += 1) {
    inside = inside.filter(({ ends }) => ends > now);
    line.push(...guests.filter(({ comes }) => comes === now));
    for (const guest of [...line]) {
      const isFree = guest.writes
        ? inside.length === 0
        : inside.every(({ guest: other }) => !other.writes);
      if (isFree) {
        const ends = now + guest.needs;
        inside.push({ guest, ends });
        times[guest.name] = [now, ends];
        line.splice(line.indexOf(guest), 1);
      } else if (rule) {
        break;
      }
    }
  }
  return times;
}
const guestsOf = (long: readonly string[]): readonly Guest[] =>
  (
    [
      ["Ben", 0],
      ["Ada", 1],
      ["Cid", 2],
      ["Dan", 4],
      ["Eve", 6],
    ] as const
  ).map(([name, comes]) => ({
    name,
    comes,
    needs: name === "Ada" ? 2 : long.includes(name) ? 7 : 3,
    writes: name === "Ada",
  }));
const longsOf = (long: readonly string[]): Longs => ({
  Ben: long.includes("Ben"),
  Cid: long.includes("Cid"),
  Dan: long.includes("Dan"),
  Eve: long.includes("Eve"),
});
/** All choices of the last step: who reads for a long time, and the rule. */
const CHOICES = Array.from({ length: 32 }, (_, n) => ({
  long: READERS.filter((_, i) => (n >> i) % 2 === 1),
  rule: n >= 16,
}));

describe("the lock", () => {
  it("gives each person the same time as a run minute by minute", () => {
    for (const { long, rule } of CHOICES) {
      const visits = visitsOf(longsOf(long), rule);
      const times = PEOPLE.map((person) => [
        person,
        [visits[person].starts, visits[person].ends] as const,
      ]);
      expect(Object.fromEntries(times), `${long} ${rule}`).toEqual(run(guestsOf(long), rule));
      const last = Math.max(...PEOPLE.map((person) => visits[person].ends));
      expect(last).toBeLessThanOrEqual(END);
    }
  });

  // The table of the research file: who reads for a long time, and the minutes of waiting.
  it.each([
    ["", 8, 2, 4],
    ["Ben", 8, 6, 15],
    ["Cid", 8, 2, 4],
    ["Dan", 10, 2, 4],
    ["Eve", 12, 2, 4],
  ])("has the minutes of the table: %s", (name, passed, writer, readers) => {
    const longs = clicksFor(name === "" ? [] : [name]);
    expect(model({ ...LAST, ...longs, rule: 0 }).waits).toEqual({ writer: passed, readers: 0 });
    expect(model({ ...LAST, ...longs, rule: 1 }).waits).toEqual({ writer, readers });
  });
});

type Picture = Drawing<Tone>;
const clicksFor = (long: readonly string[]) => ({
  ben: Number(long.includes("Ben")),
  cid: Number(long.includes("Cid")),
  dan: Number(long.includes("Dan")),
  eve: Number(long.includes("Eve")),
});
const NOTHING: QueueParams = {
  shot: 0,
  now: 0,
  rule: 0,
  ben: 0,
  cid: 0,
  dan: 0,
  eve: 0,
  start: 0,
};
const LAST: QueueParams = { ...NOTHING, shot: shotOf("try"), now: END, rule: 1 };
/** The two forms, with half of the width of each one. */
const formsOf = (p: QueueParams) => {
  const now = model(p);
  return [
    { form: "wide", picture: now.drawing, right: 800 / 9 },
    { form: "phone", picture: now.tall, right: 40 },
  ] as const;
};

/** The place of a time, from the numbers below the rows. */
function clockIn(picture: Picture): (x: number) => number {
  const at = (key: string) => {
    const found = picture.labels.find((text) => text.key === key);
    return found?.at[0] ?? Number.NaN;
  };
  const [five, ten] = [at("time 5"), at("time 10")];
  return (x) => 5 + ((x - five) / (ten - five)) * 5;
}
/** All bars: of the people who wait, who read and who write. */
const barsOf = ({ surfaces }: Picture) =>
  surfaces.filter(({ tone }) => tone === "empty" || tone === "reader" || tone === "writer");
/** The rows that a person sees: the name, the bars with their times and words, and the minutes. */
function rowsIn(whole: Picture): readonly string[] {
  // Only the texts that show completely.
  const picture = { ...whole, labels: whole.labels.filter(({ strength = 1 }) => strength > 0.95) };
  const time = clockIn(picture);
  const names = picture.labels.filter(({ key }) => PEOPLE.some((person) => person === key));
  const bars = barsOf(picture);
  return names.map((name) => {
    const [[, top], [, bottom]] = lettersOf(name);
    // On a phone, the bar is below the name.
    const own = bars.filter((bar) => {
      const box = drawnBox(bar);
      return box.bottom > top && box.top < bottom + 2;
    });
    const minutes = picture.labels.filter(
      (text) => Math.abs(text.at[1] - name.at[1]) < 1 && text !== name && text.at[0] > 0,
    );
    const words = own.map((bar) => {
      const { left, right } = drawnBox(bar);
      const inBar = picture.labels.filter((text) =>
        lettersOf(text).every((corner) => isIn(corner, drawnBox(bar))),
      );
      const word = inBar.map(({ key }) => textOf(picture, key)).join();
      const look = `${bar.tone}${bar.light === 1 ? "*" : ""}`;
      return `${look} ${Math.round(time(left))}-${Math.round(time(right))} ${word}`;
    });
    const sum = minutes
      .map(({ key }) => textOf(picture, key))
      .find((text) => text?.includes("min"));
    const small = textOf(picture, `${name.key} small`);
    const all = sum === undefined ? "no wait" : `${small} ${sum}`;
    return `${textOf(picture, name.key)}: ${words.join(", ")}; ${all}`;
  });
}
/** True if a text and a box have a common place. */
const isOver = (
  [[x0, y0], [x1, y1]]: ReturnType<typeof lettersOf>,
  { left, right, top, bottom }: ReturnType<typeof boxOf>,
): boolean => x0 < right && x1 > left && y0 < bottom && y1 > top;
/** The sides of the part of a bar that shows now. */
function drawnBox({ outline }: Surface<Tone>) {
  const [xs, ys] = [outline.map(([x]) => x), outline.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}
/** The same rows from the run of the lock, at a full minute. */
function rowsAt(long: readonly string[], rule: boolean, now: number): readonly string[] {
  const times = run(guestsOf(long), rule);
  return guestsOf(long)
    .filter(({ comes }) => comes < now)
    .map(({ name, comes, writes }) => {
      const [starts, ends] = times[name] ?? [0, 0];
      const tone = writes ? "writer" : "reader";
      const bar = (look: string, from: number, to: number, word: string): string[] =>
        to > from ? [`${look} ${from}-${to} ${to - from > 1 ? word : ""}`] : [];
      const bars = [
        ...bar("empty", comes, Math.min(starts, now), "waits"),
        ...bar(`${tone}*`, starts, Math.min(ends, now), writes ? "writes" : "reads"),
      ];
      const waited = Math.min(starts, now) - comes;
      const all = waited === 0 ? "no wait" : `${now > starts ? "waited" : "waits"} ${waited} min`;
      return `${name}: ${bars.join(", ")}; ${all}`;
    });
}

describe("the picture", () => {
  it("shows the same rows as a run of the lock, at each full minute", () => {
    for (const { long, rule } of CHOICES) {
      for (let now = 1; now <= END; now += 1) {
        const p = { ...LAST, ...clicksFor(long), rule: Number(rule), now };
        for (const { form, picture } of formsOf(p)) {
          expect(rowsIn(picture), `${form} ${long} ${rule} ${now}`).toEqual(
            rowsAt(long, rule, now),
          );
        }
      }
    }
  });

  it("has the rows in the order in which the people come", () => {
    for (const { picture } of formsOf(LAST)) {
      const names = picture.labels.filter(({ key }) => PEOPLE.some((person) => person === key));
      const sorted = [...names].sort((a, b) => a.at[1] - b.at[1]);
      expect(sorted.map(({ key }) => key)).toEqual(["Ben", "Ada", "Cid", "Dan", "Eve"]);
    }
  });

  const isAnswer = ({ parts }: Label<Tone>): boolean => {
    const tone = parts[0]?.tone;
    return tone === "answer" || (typeof tone === "object" && tone.to === "answer" && tone.k === 1);
  };
  it("has cream only for the time that Ada waited, when it is known", () => {
    expect(Object.entries(tones).filter(([, token]) => token === "sym-3")).toEqual([
      ["answer", "sym-3"],
    ]);
    const known = FILM.names.filter((name) => {
      const { drawing } = model({ ...LAST, shot: shotOf(name), ben: 1 });
      const all = labelsOf(drawing).filter(isAnswer);
      expect(all.every(({ key }) => key === "Ada minutes")).toBe(true);
      return all.length > 0;
    });
    expect(known).toEqual(["late", "soon", "try"]);
  });

  it("asks with the three answers, and does not show the answer", () => {
    for (const { picture } of formsOf(paramsAt(askAt()))) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["After Ben", { start: 1 }],
        ["After Cid", { start: 2 }],
        ["After Eve", { start: 3 }],
      ]);
      expect(rowsIn(picture).join()).not.toContain("writes");
      // Only full minutes count.
      expect(textOf(picture, "Ada minutes")).toBe("1 min");
      // No bar is at its end yet: the round end of the wait of Ada would show the answer.
      const bars = barsOf(picture);
      expect(bars).toHaveLength(3);
      for (const bar of bars) {
        expect(new Set(bars.map((one) => drawnBox(one).right.toFixed(2))).size).toBe(1);
        expect(boxOf(picture, bar.key).right - drawnBox(bar).right).toBeGreaterThan(1);
      }
    }
  });

  it("has a click for each reader and for the rule in the last step", () => {
    for (const { long, rule } of CHOICES) {
      const p = { ...LAST, ...clicksFor(long), rule: Number(rule) };
      for (const { picture } of formsOf(p)) {
        const rows = picture.areas.slice(0, 4);
        expect(rows.map(({ label, set }) => [label, set])).toEqual(
          READERS.map((reader) => {
            const [is, next] = long.includes(reader) ? [7, 3] : [3, 7];
            return [
              `${reader} reads for ${is} minutes. Change it to ${next}.`,
              { [reader.toLowerCase()]: next === 7 ? 1 : 0 },
            ];
          }),
        );
        // Each place takes the click for the bars and the name of its own reader only.
        rows.forEach(({ corners }, i) => {
          const box = drawnBox({ outline: corners } as Surface<Tone>);
          const names = picture.labels.filter((text) =>
            lettersOf(text).every((corner) => isIn(corner, box)),
          );
          const people = names.map(({ key }) => key).filter((key) => /^[A-Z][a-z]{2}$/.test(key));
          expect(people).toEqual([READERS[i]]);
          const bars = picture.surfaces.filter((bar) => {
            const { left, right, top, bottom } = drawnBox(bar);
            return isIn([left, top], box) && isIn([right, bottom], box);
          });
          expect(new Set(bars.map(({ key }) => key.slice(0, 3)))).toEqual(new Set([READERS[i]]));
        });
        // A second click on the button gives the rule back to the steps: then nobody passes.
        expect(
          picture.areas.slice(4).map(({ label, set, pressed }) => [label, set, pressed]),
        ).toEqual([["Let readers pass Ada", { rule: 0 }, !rule]]);
        const on = picture.surfaces.filter(({ tone }) => tone === "text");
        expect(on.map(({ key }) => textOf(picture, key))).toEqual(
          rule ? [] : ["Let readers pass Ada"],
        );
      }
    }
  });

  it("has nothing to click in the other shots and while the picture moves", () => {
    const asks = ["ask", "try"].map(shotOf);
    for (let shot = 0; shot <= FILM.names.length - 1; shot += 0.25) {
      if (!asks.includes(shot)) {
        for (const { picture } of formsOf({ ...NOTHING, shot, now: 5 })) {
          expect(picture.areas, `${shot}`).toEqual([]);
        }
      }
    }
  });

  const bit = fc.nat(1);
  const params: fc.Arbitrary<QueueParams> = fc.record({
    shot: fc.integer({ min: 0, max: (FILM.names.length - 1) * 20 }).map((n) => n / 20),
    now: fc.integer({ min: 0, max: END * 40 }).map((n) => n / 40),
    rule: bit,
    ben: bit,
    cid: bit,
    dan: bit,
    eve: bit,
    start: fc.nat(ANSWERS.length),
  });
  test.prop([params])("is in the frame, and no text lies on another text or on a pill", (p) => {
    for (const { form, picture, right } of formsOf(p)) {
      expect(outsideOf(picture, right), form).toEqual([]);
      expect(textsOnTexts(picture), form).toEqual([]);
      expect(doubleKeys(picture), form).toEqual([]);

      for (const { key, tone } of picture.surfaces) {
        const box = boxOf(picture, key);
        const isPill = tone === "button" || tone === "text";
        const texts = isPill ? picture.labels.filter((text) => isOver(lettersOf(text), box)) : [];
        expect(texts.filter((text) => text.key !== key)).toEqual([]);
      }
    }
  });
  test.prop([params])("keeps each word of a bar in its bar, and nothing shows after now", (p) => {
    for (const { picture } of formsOf(p)) {
      const time = clockIn(picture);
      for (const { key, outline } of barsOf(picture)) {
        const box = drawnBox({ outline } as Surface<Tone>);
        expect(time(box.right)).toBeLessThan(p.now + 0.05);
        const word = picture.labels.find((text) => text.key === `${key} word`);
        expect(word === undefined || lettersOf(word).every((one) => isIn(one, box))).toBe(true);
      }
    }
  });
});

const paramsAt = (t: number) => scene.frame(t, {}).params as unknown as QueueParams;
const stepOf = (id: string) => {
  const step = scene.steps.find((one) => one.id === id);
  if (step === undefined) {
    throw new Error(`There is no step ${id}.`);
  }
  return step;
};
/** The parameters at all moments with this caption. */
const momentsWith = (words: string): readonly QueueParams[] =>
  Array.from({ length: Math.floor(scene.duration * 10) }, (_, i) => i / 10 + 0.05)
    .filter((t) => scene.frame(t, {}).caption === words)
    .map(paramsAt);
/** A moment at which the scene waits for the answer. */
function askAt(): number {
  for (let t = stepOf("rule").start; t < stepOf("rule").end; t += 0.05) {
    if (paramsAt(t).shot === shotOf("ask")) {
      return t + 0.2;
    }
  }
  throw new Error("The scene has no question.");
}

describe("the film", () => {
  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      // 40 pictures for each part of 4 seconds are enough, because the search goes on in a large change.
      const at = (part: number) => model(paramsAt(part * 4))[form];
      expect(jumpsOf(at, scene.duration / 4)).toEqual([]);
    }
  });

  /** What each person does at each moment of a caption, from the run of the lock. In this order: Ben, Ada, Cid, Dan, Eve. */
  function statesOf(): Readonly<Record<string, readonly string[]>> {
    const seen: Record<string, string[]> = {};
    for (let t = 0.05; t < scene.duration; t += 0.1) {
      const { caption } = scene.frame(t, {});
      const { now, rule, ben } = paramsAt(t);
      const guests = guestsOf(ben === 1 ? ["Ben"] : []);
      const times = run(guests, rule === 1);
      const state = guests
        .filter(({ comes }) => comes < now)
        .map(({ name, writes }) => {
          const [starts, ends] = times[name] ?? [0, 0];
          return now <= starts ? "waits" : now >= ends ? "-" : writes ? "writes" : "reads";
        })
        .join(" ");
      seen[caption] ??= [];
      if (seen[caption].at(-1) !== state) {
        seen[caption].push(state);
      }
    }
    return seen;
  }
  it("says what the lock does at this moment", () => {
    const day: Readonly<Record<string, readonly string[]>> = {
      "Ben reads the list.": ["reads"],
      "Ada wants to change the list.": ["reads waits"],
      "A writer must be alone: Ada waits.": ["reads waits"],
      "Cid may read, too: readers share.": ["reads waits reads", "- waits reads"],

      "Ben stops, but Cid still reads.": ["- waits reads"],
      "Dan starts before Cid stops.": ["- waits reads reads", "- waits - reads"],
      "Eve starts before Dan stops.": [
        "- waits - reads",
        "- waits - reads reads",
        "- waits - - reads",
      ],
      "So there is always a reader.": ["- waits - - reads"],
      "If this goes on, Ada never writes.": ["- waits - - reads"],
      "Here, Ada can write after Eve.": ["- waits - - reads", "- writes - - -"],
      "Ada waited for 8 minutes.": ["- - - - -"],

      // The time goes back.
      "Back to the time when Cid comes.": [],
      "Now nobody may pass Ada.": ["reads waits"],
      "So Cid must wait behind Ada.": ["reads waits waits"],
      "When can Ada write now?": ["reads waits waits"],
      "After Ben: then nobody else reads.": [
        "reads waits waits",
        "- writes waits",
        "- writes waits waits",
        "- - waits waits",
      ],
      "Ada waited only 2 minutes.": ["- - waits waits"],
      "Then Cid and Dan read together.": ["- - waits waits", "- - reads reads"],
      "Eve can read at once: Ada is done.": ["- - reads reads reads", "- - - - reads"],
      "But Cid and Dan had to wait, too.": ["- - - - -"],

      // The time goes back.
      "What if Ben reads for 7 minutes?": [],
      "Then Ada waits for longer.": ["reads waits waits"],
      "And all others wait behind Ada.": [
        "reads waits waits waits",
        "reads waits waits waits waits",
      ],
      "Only Ben reads, and four wait.": ["reads waits waits waits waits"],
      "Ada writes, then the others read.": [
        "reads waits waits waits waits",
        "- writes waits waits waits",
        "- - reads reads reads",
        "- - - - -",
      ],

      "Who reads longer? Click a reader.": ["- - - - -"],
    };
    const seen = statesOf();

    expect(Object.keys(seen)).toEqual(Object.keys(day));
    const checked = Object.entries(seen).map(([caption, states]) => [
      caption,
      day[caption]?.length === 0 ? [] : states,
    ]);
    expect(Object.fromEntries(checked)).toEqual(day);
  });

  it("changes the rule and the reader when this does not change the bars", () => {
    let changes = 0;
    for (let t = 0; t < stepOf("try").start; t += 0.05) {
      const [before, after] = [paramsAt(t), paramsAt(t + 0.05)];
      if (before.rule !== after.rule || before.ben !== after.ben) {
        changes += 1;
        const old = { ...after, rule: before.rule, ben: before.ben, now: before.now };
        formsOf(old).forEach(({ picture }, i) => {
          const next = formsOf({ ...after, now: before.now })[i]?.picture;
          const outlines = (some: Picture | undefined) =>
            some === undefined
              ? []
              : barsOf(some).map(({ outline }) =>
                  outline.map((place) => place.map((one) => one.toFixed(3))),
                );
          expect(outlines(next)).toEqual(outlines(picture));
        });
      }
    }
    expect(changes).toBe(2);
  });

  it("says the minutes that the picture shows", () => {
    for (const [words, writer] of [
      ["Ada waited for 8 minutes.", 8],
      ["Ada waited only 2 minutes.", 2],
    ] as const) {
      const all = momentsWith(words);
      expect(all.length).toBeGreaterThan(5);
      for (const p of all) {
        expect(model(p).waits.writer).toBe(writer);
        expect(textOf(model(p).drawing, "Ada minutes")).toBe(`${writer} min`);
      }
    }
    // This question comes before the time at which Ben would stop.
    expect(momentsWith("What if Ben reads for 7 minutes?").at(-1)?.now).toBeLessThan(3);
    const { drawing } = model(paramsAt(stepOf("long").end - 0.1));
    expect(rowsIn(drawing)[0]).toBe("Ben: reader* 0-7 reads; no wait");
  });

  it("replies to each answer", () => {
    const reply = (start: number) => captionsOf(scene, "rule", { start })[4];
    expect([1, 2, 3].map(reply)).toEqual([
      "Right: then nobody else reads.",
      "No, after Ben: Cid is behind Ada.",
      "No, after Ben: Eve comes later.",
    ]);
  });

  it("says the minutes of each choice in the last step", () => {
    const { start, end } = stepOf("try");
    for (const { long, rule } of CHOICES) {
      const { caption } = scene.frame((start + end) / 2, {
        ...clicksFor(long),
        rule: Number(rule),
      });
      const times = run(guestsOf(long), rule);
      const waited = guestsOf(long).map(({ name, comes }) => (times[name]?.[0] ?? 0) - comes);
      const [writer = 0] = waited.slice(1);
      const readers = waited.reduce((sum, one) => sum + one, 0) - writer;
      expect(caption).toBe(
        rule && long.join() === "Ben"
          ? "Who reads longer? Click a reader."
          : `Ada waits ${writer} min, readers ${readers} in all.`,
      );
    }
  });
});
