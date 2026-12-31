import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  jumpsOf,
  labelsOf,
  notesOnPills,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type FairParams, model, type Tone } from "./math";
import { FILM, NOTES, shotOf } from "./math/film";
import { TALL, WIDE, xOf, yOf } from "./math/form";
import {
  JOBS,
  type Job,
  OWN_END,
  PAUSE,
  type Pause,
  type PerJob,
  PLAIN_END,
  type Run,
  runOf,
  SHARES,
  STORY_END,
  storyOf,
} from "./math/run";
import { scene } from "./scene";

/** The names of the jobs that get the CPU, minute by minute. */
const orderOf = ({ turns }: Run): readonly Job[] => turns.map(({ job }) => job);
/** How often a job had the CPU in some minutes of a run. */
const minutesOf = (run: Run, job: Job, from: number, to: number): number =>
  orderOf(run)
    .slice(from, to)
    .filter((one) => one === job).length;

/**
 * The other way without a pause: write down all counts at which a turn of a job starts, and sort them.
 * The place in the list is the minute.
 */
function sortedStarts(shares: PerJob, until: number): readonly Job[] {
  const starts = JOBS.flatMap((job, row) =>
    Array.from({ length: until }, (_, turns) => ({ job, row, at: turns / shares[job] })),
  );
  // Compare two fractions without a division, so that equal ones are equal.
  return starts
    .sort((a, b) => a.at - b.at || a.row - b.row)
    .slice(0, until)
    .map(({ job }) => job);
}

/**
 * The other way with a pause: only the minutes of each job are known, and the count is calculated again
 * from them each time. A job that moves up gets the difference as an extra.
 */
function machine(shares: PerJob, until: number, pause: Pause | null) {
  const had: Record<Job, number> = { game: 0, video: 0, backup: 0 };
  const extra: Record<Job, number> = { game: 0, video: 0, backup: 0 };
  const countOf = (job: Job) => extra[job] + (6 * had[job]) / shares[job];
  const order: Job[] = [];
  const counts: PerJob[] = [];
  for (let minute = 0; minute <= until; minute++) {
    if (pause?.movesUp && pause.to === minute) {
      const { job } = pause;
      const behind =
        Math.min(...JOBS.filter((one) => one !== job).map((one) => countOf(one))) - countOf(job);
      extra[job] += Math.max(behind, 0);
    }
    counts.push({ game: countOf("game"), video: countOf("video"), backup: countOf("backup") });
    const ready = JOBS.filter(
      (job) => pause === null || job !== pause.job || minute < pause.from || pause.to - 1 < minute,
    );
    const next = ready.find((job) => ready.every((other) => countOf(job) <= countOf(other)));
    if (next !== undefined && minute < until) {
      order.push(next);
      had[next] += 1;
    }
  }
  return { order, counts };
}

const anyShares = (...shares: readonly number[]) =>
  fc.record({
    game: fc.constantFrom(...shares),
    video: fc.constantFrom(...shares),
    backup: fc.constantFrom(...shares),
  });
/** Shares for which a minute counts a number without a rest, or a half. */
const shares = anyShares(1, 2, 3, 4, 6);
const until = fc.integer({ min: 0, max: 40 });
const pauses = fc
  .record({
    job: fc.constantFrom(...JOBS),
    from: fc.integer({ min: 0, max: 20 }),
    long: fc.integer({ min: 1, max: 15 }),
    movesUp: fc.boolean(),
  })
  .map(({ job, from, long, movesUp }): Pause => ({ job, from, to: from + long, movesUp }));

describe("the smallest count goes next", () => {
  test.prop([shares, until])("gives the order of all starts, sorted by their count", (own, n) => {
    expect(orderOf(runOf({ shares: own, until: n, pause: null }))).toEqual(sortedStarts(own, n));
  });

  test.prop([shares, until, pauses])("is the same as in another machine", (own, n, pause) => {
    const run = runOf({ shares: own, until: n, pause });
    const other = machine(own, n, pause);
    expect(orderOf(run)).toEqual(other.order);
    expect(run.counts).toEqual(other.counts);
    for (const { job, minute, from, to } of run.turns) {
      expect([from, to - from]).toEqual([run.counts[minute]?.[job], 6 / own[job]]);
    }
  });

  test.prop([shares, until])("keeps the counts together, up to the largest step", (own, n) => {
    const { counts } = runOf({ shares: own, until: n, pause: null });
    const largest = Math.max(...JOBS.map((job) => 6 / own[job]));
    for (const now of counts) {
      expect(Math.max(...Object.values(now)) - Math.min(...Object.values(now))).toBeLessThanOrEqual(
        largest,
      );
    }
  });

  test.prop([shares, until])("gives exact shares if and only if all counts are equal", (own, n) => {
    const run = runOf({ shares: own, until: n, pause: null });
    const now = run.counts[n] ?? SHARES;
    const isEqual = now.game === now.video && now.video === now.backup;
    const had = JOBS.map((job) => minutesOf(run, job, 0, n));
    const all = JOBS.reduce((sum, job) => sum + own[job], 0);
    const isExact = JOBS.every((job, i) => (had[i] ?? 0) * all === n * own[job]);
    expect(isEqual).toBe(isExact);
  });

  test.prop([shares, until, pauses])("never moves a count back after a pause", (own, n, pause) => {
    const { counts } = runOf({ shares: own, until: n, pause });
    for (const [i, now] of counts.entries()) {
      for (const job of JOBS) {
        expect(now[job]).toBeGreaterThanOrEqual(counts[i - 1]?.[job] ?? 0);
      }
    }
  });

  it("goes the same way in the first minutes if each minute counts the same", () => {
    const plain = runOf({
      shares: { game: 1, video: 1, backup: 1 },
      until: PLAIN_END,
      pause: null,
    });
    expect(orderOf(plain)).toEqual(orderOf(storyOf(false)).slice(0, PLAIN_END));
  });
});

type Picture = Drawing<Tone>;
const formsOf = (p: FairParams) =>
  [
    [WIDE, model(p).drawing],
    [TALL, model(p).tall],
  ] as const;
const atTime = (t: number) => scene.frame(t, {}).params as unknown as FairParams;
/** The scene as it plays, in small steps. */
const PLAYED = Array.from({ length: Math.floor(scene.duration / 0.05) }, (_, i) => {
  const t = i * 0.05;
  const { params, caption } = scene.frame(t, {});
  return { t, caption, params: params as unknown as FairParams };
});
const FILMED = PLAYED.map(({ params: p }) => model(p));
const moment = fc.constantFrom(...PLAYED).map(({ params }) => params);
const TRY: FairParams = {
  shot: shotOf("own"),
  now: STORY_END,
  own: 1,
  who: 0,
  ...SHARES,
  minute: OWN_END,
};
const tried = fc
  .record({ own: anyShares(1, 2, 3), minute: fc.integer({ min: 0, max: OWN_END }) })
  .map(({ own, minute }): FairParams => ({ ...TRY, ...own, minute }));
const params = fc.oneof({ weight: 3, arbitrary: moment }, { weight: 1, arbitrary: tried });

/** What the picture must show, from the other machine. */
function expectedOf(p: FairParams) {
  const { up } = FILM.at(p.shot);
  return p.own === 1
    ? { now: p.minute, shares: p as PerJob, ...machine(p, OWN_END + 1, null) }
    : {
        now: p.now,
        shares: SHARES,
        ...machine(SHARES, STORY_END, { ...PAUSE, movesUp: up > 0 }),
      };
}
const sidesOf = (picture: Picture, key: string) => {
  const xs = picture.surfaces.find((one) => one.key === key)?.outline.map(([x]) => x) ?? [];
  return [Math.min(...xs), Math.max(...xs)] as const;
};
/** The place of the mark of a job. */
const markOf = (picture: Picture, job: Job): number => {
  const [left, right] = sidesOf(picture, `mark ${job}`);
  return (left + right) / 2;
};
const labelOf = (picture: Picture, key: string) =>
  labelsOf(picture).find((text) => text.key === key);
/** How strong a text is, or 0 if the picture does not have it. */
const showsText = (picture: Picture, key: string): number => labelOf(picture, key)?.strength ?? 0;

describe("the picture", () => {
  test.prop([params, fc.constantFrom(...JOBS)])(
    "has a piece for each minute of a job, as long as the minute counts",
    (p, job) => {
      const { order, counts, now, shares: own } = expectedOf(p);
      const { far, weighted, seen } = FILM.at(p.shot);
      const reach = 12 + 18 * far;
      const step = 6 + (6 / own[job] - 6) * weighted;
      const minutes = order.flatMap((one, minute) => (one === job && minute < now ? [minute] : []));
      for (const [form, picture] of formsOf(p)) {
        const drawn = picture.surfaces.filter(({ key }) => key.startsWith(`turn ${job} `));
        const isSeen = seen[job] > 0;
        expect(drawn.length).toBe(isSeen ? minutes.length : 0);
        for (const [i, minute] of (isSeen ? minutes : []).entries()) {
          const [left, right] = sidesOf(picture, `turn ${job} ${i}`);
          // With the weights, the count of the machine. Before that, all minutes are one after the other.
          const from = weighted === 1 ? (counts[minute]?.[job] ?? 0) : i * step;
          const to = from + step * Math.min(1, now - minute);
          expectClose(left, xOf(form, reach, from));
          const end = xOf(form, reach, to);
          expect(right).toBeLessThanOrEqual(end + 1e-9);
          expect(right).toBeGreaterThan(end - form.between - 1e-9);
          if (i === minutes.length - 1 && now !== PAUSE.to) {
            expectClose(markOf(picture, job), end);
          }
        }
        if (minutes.length === 0 && strengthOf(picture, `mark ${job}`) > 0) {
          expectClose(markOf(picture, job), xOf(form, reach, 0));
        }
      }
    },
  );

  test.prop([params])("says the CPU time of each job, and what a minute counts", (p) => {
    const { order, now, shares: own } = expectedOf(p);
    const { shares: shown } = FILM.at(p.shot);
    for (const [, picture] of formsOf(p)) {
      for (const job of JOBS) {
        const had = order.filter((one, minute) => one === job && minute + 1 <= now).length;
        const time = textOf(picture, `time ${job}`);
        expect(time === undefined || time === `${had} min`).toBe(true);
        expect(textOf(picture, `share ${job}`)).toBe(shown === 0 ? undefined : `share ${own[job]}`);
        for (const { key } of labelsOf(picture)) {
          if (key.startsWith(`number ${job} `)) {
            expect(textOf(picture, key)).toBe(String(6 / own[job]));
          }
        }
      }
    }
  });

  test.prop([tried])("has a number in each piece at rest, and a sum below its end", (p) => {
    for (const [form, picture] of formsOf(p)) {
      for (const job of JOBS) {
        const numbers = labelsOf(picture)
          .filter(({ key }) => key.startsWith(`number ${job} `))
          .map(({ key, strength }) => {
            expect(strength).toBe(1);
            return Number(textOf(picture, key));
          });
        const sum = numbers.reduce((all, one) => all + one, 0);
        expectClose(markOf(picture, job), xOf(form, 30, sum));
      }
    }
  });

  test.prop([params])("has each number of the count at its place", (p) => {
    const reach = 12 + 18 * FILM.at(p.shot).far;
    for (const [form, picture] of formsOf(p)) {
      for (const text of labelsOf(picture)) {
        const [, tick] = /^count (\d+)$/.exec(text.key) ?? [];
        if (tick !== undefined) {
          const [left, right] = edgesOf(text);
          expect(Math.abs((left + right) / 2 - xOf(form, reach, Number(tick)))).toBeLessThan(0.1);
        }
      }
    }
  });

  test.prop([moment])("has light only on the piece of the job that has the CPU", (p) => {
    const { order, now } = expectedOf(p);
    for (const [, { surfaces }] of formsOf(p)) {
      const bright = surfaces.filter(({ key, light }) => key.startsWith("turn ") && light > 0.01);
      expect(bright.length).toBeLessThanOrEqual(1);
      for (const { key } of bright) {
        expect(key.split(" ")[1]).toBe(order[Math.floor(now)]);
      }
      const part = now - Math.floor(now);
      expect(bright.length === 1 || part < 0.02 || part > 0.98 || now === 0).toBe(true);
    }
  });

  test.prop([params])('has the word "next" only at the smallest count', (p) => {
    const { counts, now } = expectedOf(p);
    for (const [, picture] of formsOf(p)) {
      const shown = JOBS.filter((job) => showsText(picture, `next ${job}`) > 0.5);
      const isTold =
        FILM.at(p.shot).next === 1 && JOBS.every((job) => FILM.at(p.shot).seen[job] === 1);
      expect(shown.length).toBe(isTold ? 1 : shown.length);
      for (const job of shown) {
        const all = counts[Math.floor(now)] ?? SHARES;
        expect(all[job]).toBe(Math.min(...Object.values(all)));
      }
    }
  });

  it("has an empty place for the pause after the game has moved up", () => {
    const p = atTime((scene.steps.find(({ id }) => id === "up")?.end ?? 0) - 0.01);
    for (const [form, picture] of formsOf(p)) {
      const [from, to] = [xOf(form, 30, 12), xOf(form, 30, 24)];
      const inPause = picture.surfaces
        .filter(({ key }) => key.startsWith("turn game "))
        .filter(({ key }) => {
          const [left, right] = sidesOf(picture, key);
          return right > from + 0.01 && left < to - 0.01;
        });
      expect(inPause).toEqual([]);
      expect(textOf(picture, "skipped game")).toBe("pause");
      const [left, right] = edgesOf(
        labelOf(picture, "skipped game") ?? expect.fail("No word for the pause."),
      );
      expect(from < left && right < to).toBe(true);
    }
  });

  it("has a line from the others to the game while the game is behind", () => {
    const { shot, now } = { shot: shotOf("far behind"), now: PAUSE.to };
    for (const [form, picture] of formsOf({ ...TRY, own: 0, shot, now })) {
      const [line] = picture.lines;
      const xs = line?.points.map(([x]) => x) ?? [];
      expect(xs.length).toBe(2);
      for (const x of xs) {
        expectClose(x, markOf(picture, "video"));
        expectClose(x, markOf(picture, "backup"));
        expectClose(x, xOf(form, 30, 24));
      }
      // It starts above the row of the game, and ends at the mark of the video.
      const ys = line?.points.map(([, y]) => y) ?? [];
      expect(Math.min(...ys)).toBeLessThan(boxOf(picture, "row game").top);
      expectClose(Math.max(...ys), boxOf(picture, "mark video").top);
      expect(textOf(picture, "behind game")).toBe("12 behind");
      expectClose(markOf(picture, "game"), xOf(form, 30, 12));
    }
    // It is gone when the game is at the same place.
    expect(model({ ...TRY, own: 0, shot: shotOf("up"), now }).drawing.lines).toEqual([]);
  });

  test.prop([params])("has no line while the game is not behind", (p) => {
    const { now } = expectedOf(p);
    const isBehind = p.own === 0 && now >= PAUSE.to;
    for (const [, picture] of formsOf(p)) {
      expect(picture.lines.length).toBeLessThanOrEqual(isBehind ? 1 : 0);
    }
  });

  it("has a quiet mark for the game during the pause", () => {
    for (const { params: p } of PLAYED.filter(({ params: { now } }) => now > 12.1 && now < 17.9)) {
      for (const [, picture] of formsOf(p)) {
        const lights = JOBS.map(
          (job) => picture.surfaces.find(({ key }) => key === `mark ${job}`)?.light,
        );
        expect(lights).toEqual([0, 1, 1]);
        expect(textOf(picture, "pause game")).toBe("pause");
      }
    }
  });

  test.prop([moment])("has the color of the answer only while all counts are equal", (p) => {
    const { drawing } = model(p);
    const isAnswer = JOBS.map((job) => {
      const tone = labelOf(drawing, `time ${job}`)?.parts[0]?.tone;
      return typeof tone === "object" ? tone.k > 0 && tone.to === "answer" : tone === "answer";
    });
    const isExact = FILM.at(p.shot).exact > 0;
    expect(isAnswer).toEqual(JOBS.map(() => isExact));
    if (FILM.at(p.shot).exact === 1) {
      expect(new Set(JOBS.map((job) => markOf(drawing, job).toFixed(6))).size).toBe(1);
    }
  });

  it("has nothing that comes or goes at once, as it plays", () => {
    const EVERY = 4;
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (place: number) => model(atTime(place * EVERY))[form];
      expect(jumpsOf(pictureAt, (scene.duration - 0.01) / EVERY, "lines too")).toEqual([]);
    }
  });

  it("moves each mark and each text, and none of them jumps", () => {
    const LIMIT = 2;
    for (const form of ["drawing", "tall"] as const) {
      const filmed = new Map(PLAYED.map(({ t }, i) => [t, FILMED[i]?.[form]]));
      const found = new Map<number, ReadonlyMap<string, number>>();
      /** The places of all that a person can see at a time. */
      const placesAt = (t: number): ReadonlyMap<string, number> => {
        const known = found.get(t);
        if (known !== undefined) {
          return known;
        }
        const picture = filmed.get(t) ?? model(atTime(t))[form];
        const marks = JOBS.filter((job) => strengthOf(picture, `mark ${job}`) > 0.05);
        const texts = labelsOf(picture).filter(({ strength }) => strength > 0.05);
        const places = new Map([
          ...marks.map((job) => [`mark ${job}`, markOf(picture, job)] as const),
          ...texts.map(({ key, at: [x] }) => [key, x] as const),
        ]);
        found.set(t, places);
        return places;
      };
      const wayOf = (key: string, from: number, to: number): number => {
        const [before, after] = [placesAt(from).get(key), placesAt(to).get(key)];
        return before === undefined || after === undefined ? 0 : Math.abs(after - before);
      };
      const jumps = PLAYED.slice(1).flatMap(({ t }, i) => {
        const before = PLAYED[i]?.t ?? 0;
        return [...placesAt(t).keys()].filter((key) => {
          // A fast motion becomes small in a small step, and a jump stays.
          let [low, high] = [before, t];
          for (let k = 0; k < 8 && wayOf(key, low, high) > LIMIT; k++) {
            const middle = (low + high) / 2;
            [low, high] =
              wayOf(key, low, middle) > wayOf(key, middle, high) ? [low, middle] : [middle, high];
          }
          return wayOf(key, low, high) > LIMIT;
        });
      });
      expect(jumps).toEqual([]);
    }
  });

  it("never lets a piece flash", () => {
    const pictures = FILMED.map(({ drawing }) => drawing);
    expect(flashesIn(pictures, 5)).toEqual([]);
  });

  it("has left the step before when a person goes to a step", () => {
    for (const { start } of scene.steps.slice(1)) {
      // The shot of the step is there, without a rest of an old note.
      expect(Number.isInteger(atTime(start).shot)).toBe(true);
    }
    const startOf = (step: string) =>
      model(atTime(scene.steps.find(({ id }) => id === step)?.start ?? 0)).drawing;
    expect(textOf(startOf("up"), "behind game")).toBe("12 behind");
    expect(textOf(startOf("up"), "time game")).toBe("6 min");
    const { surfaces } = startOf("pause");
    expect(surfaces.find(({ key }) => key === "mark game")?.light).toBe(0);
  });

  it("goes back in time only one time, and tells it", () => {
    const back = PLAYED.filter(({ params: { now } }, i) => {
      const before = PLAYED[i - 1]?.params.now ?? 0;
      return now < before - 1e-9;
    });
    expect(new Set(back.map(({ caption }) => caption))).toEqual(
      new Set(["Once more: the game comes back."]),
    );
    // Nobody sees how: the game is away then.
    for (const { params: p } of back) {
      for (const [, picture] of formsOf(p)) {
        expect([showsText(picture, "time game"), strengthOf(picture, "mark game")]).toEqual([0, 0]);
      }
    }
  });

  const expectInOrder = (p: FairParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["who", "button"])).toEqual([]);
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
    // A note has two lines on a phone. A number of a short piece needs room for it.
    const wordsIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ key, strength = 1 }) => strength > 0.99 && !/^(number|minute) /.test(key))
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
  const at = (words: string): FairParams => {
    const t = last.get(words);
    if (t === undefined) {
      throw new Error(`No caption "${words}".`);
    }
    return atTime(t);
  };
  const noteAt = (p: FairParams) =>
    Object.entries(FILM.at(p.shot).notes).find(([, k]) => k === 1)?.[0];
  const story = (movesUp: boolean) => machine(SHARES, STORY_END, { ...PAUSE, movesUp });
  const hadIn = (order: readonly Job[], from: number, to: number) =>
    JOBS.map((job) => order.slice(from, to).filter((one) => one === job).length);

  it("have each note at its caption", () => {
    const told = PLAYED.flatMap(({ caption, params: p }, i) => {
      const isAtRest = PLAYED[i + 1]?.params.shot === p.shot;
      const id = noteAt(p);
      return isAtRest && id !== undefined ? [`${caption} ${id}`] : [];
    });
    expect([...new Set(told)]).toEqual([
      "Their shares are 3, 2 and 1. part",
      "The smallest count goes next. equal",
      "But then all jobs get the same. wrong",
      "So one minute counts 2, 3 or 6. divided",
      "The game: it is furthest behind. why",
      "All are at 6, after 3, 2 and 1 min. exact",
      "The counts stay close together. gap",
      "The two others share the CPU. ready",
      "For 6 minutes, the others wait. longer",
      "Better: it moves up to the others. level",
      "But the pause is not paid back. lost",
      "But the pause is not paid back. often",
      "Click a name: its share changes. own",
    ]);
  });

  it("say who goes first if two counts are equal", () => {
    expect(NOTES.equal).toEqual(["If two counts are equal,", "the upper job goes first."]);
    const { order, counts } = story(false);
    const upper = order.slice(0, PAUSE.from).map((_, minute) => {
      const now = counts[minute] ?? SHARES;
      const first = JOBS.filter((job) => now[job] === Math.min(...Object.values(now)));
      return first.reduce((a, b) => (yOf(WIDE, a) < yOf(WIDE, b) ? a : b));
    });
    expect(order.slice(0, PAUSE.from)).toEqual(upper);
  });

  it("say the shares, and what they are worth", () => {
    expect(at("Their shares are 3, 2 and 1.").shot).toBe(shotOf("shares"));
    expect(Object.values(SHARES)).toEqual([3, 2, 1]);
    expect(NOTES.part).toEqual(["So of 6 minutes,", "they should get 3, 2 and 1."]);
    expect(SHARES.game + SHARES.video + SHARES.backup).toBe(6);
    expect(NOTES.wrong[0]).toBe(`The game should get ${SHARES.game / SHARES.backup} times`);
  });

  it("say that all get the same if each minute counts the same", () => {
    const p = at("But then all jobs get the same.");
    expect(FILM.at(p.shot).weighted).toBe(0);
    const { drawing } = model(p);
    expect(JOBS.map((job) => textOf(drawing, `time ${job}`))).toEqual(["1 min", "1 min", "1 min"]);
    expect(new Set(JOBS.map((job) => markOf(drawing, job).toFixed(6))).size).toBe(1);
  });

  it("say what a minute counts", () => {
    const { drawing } = model(at("So one minute counts 2, 3 or 6."));
    const numbers = JOBS.map((job) => textOf(drawing, `number ${job} 0 words`));
    expect(numbers).toEqual(["2", "3", "6"]);
    const [any] = /\d+/.exec(NOTES.divided[0]) ?? [];
    expect(numbers).toEqual(JOBS.map((job) => String(Number(any) / SHARES[job])));
    expect(
      JOBS.map((job) => Number(textOf(drawing, `number ${job} 0 words`)) * SHARES[job]),
    ).toEqual([6, 6, 6]);
  });

  it("ask at a moment at which the smallest count is not the least CPU time", () => {
    const { now } = at("Who goes next?");
    const { order, counts } = story(false);
    const had = hadIn(order, 0, now);
    expect(order[now]).toBe("game");
    expect(Math.min(...had)).toBe(had[JOBS.indexOf("backup")]);
    expect(NOTES.why).toEqual([
      `It had ${had[0]} minutes already,`,
      `but its count is only ${counts[now]?.game}.`,
    ]);
    expect(had[0]).toBe(Math.max(...had));
    // The picture does not give the answer away.
    const { drawing } = model(at("Who goes next?"));
    expect(JOBS.map((job) => showsText(drawing, `next ${job}`))).toEqual([0, 0, 0]);
  });

  it("answer the person", () => {
    const t = last.get("The game: it is furthest behind.") ?? 0;
    expect([0, 1, 2].map((who) => scene.frame(t, who === 0 ? {} : { who }).caption)).toEqual([
      "The game: it is furthest behind.",
      "The game: it is furthest behind.",
      "No: the game is furthest behind.",
    ]);
  });

  it("say that all are at 6, and stay together", () => {
    const { order, counts } = story(false);
    const p = at("All are at 6, after 3, 2 and 1 min.");
    expect(counts[p.now]).toEqual({ game: 6, video: 6, backup: 6 });
    expect(hadIn(order, 0, p.now)).toEqual([3, 2, 1]);
    expect(noteAt(p)).toBe("exact");
    const gaps = counts
      .slice(0, PAUSE.from + 1)
      .map((now) => Math.max(...Object.values(now)) - Math.min(...Object.values(now)));
    const [ahead] = /\d+/.exec(NOTES.gap.join(" ")) ?? [];
    expect(Math.max(...gaps)).toBeLessThanOrEqual(Number(ahead));
    // The sentence is about the largest step.
    expect(Number(ahead)).toBe(6 / Math.min(...Object.values(SHARES)));
    expect(at("The counts stay close together.").now).toBe(PAUSE.from);
    // The caption about 6 comes when it is true.
    const early = PLAYED.filter(({ caption }) => caption === "All are at 6, after 3, 2 and 1 min.");
    expect(early.every(({ params: { now } }) => now === 6)).toBe(true);
  });

  it("say what happens after a pause, without a repair", () => {
    const { order, counts } = story(false);
    expect(hadIn(order, PAUSE.from, PAUSE.to)).toEqual([0, 4, 2]);
    expect(NOTES.ready).toEqual(["Of 3 minutes, the video gets 2", "and the backup gets 1."]);
    expect(at("The game comes back, far behind.").now).toBe(PAUSE.to);
    expect(counts[PAUSE.to]).toEqual({ game: 12, video: 24, backup: 24 });
    const alone = order.slice(PAUSE.to).filter((job) => job === "game").length;
    expect("For 6 minutes, the others wait.").toContain(` ${alone} minutes`);
    expect(alone).toBe(STORY_END - PAUSE.to);
    // After a longer pause, the game has the CPU alone for a longer time.
    const aloneAfter = (long: number) => {
      const pause = { ...PAUSE, to: PAUSE.from + long, movesUp: false };
      const next = machine(SHARES, 200, pause).order.slice(pause.to);
      return next.findIndex((job) => job !== "game");
    };
    expect(aloneAfter(12)).toBeGreaterThan(aloneAfter(6));
    expect(aloneAfter(24)).toBeGreaterThan(aloneAfter(12));
  });

  it("say what the repair does, and what it costs", () => {
    const { order, counts } = story(true);
    const up = at("Better: it moves up to the others.");
    expect(up.now).toBe(PAUSE.to);
    const { drawing } = model(up);
    expectClose(markOf(drawing, "game"), markOf(drawing, "video"));
    expect(counts[PAUSE.to]?.game).toBe(24);
    expect(hadIn(order, PAUSE.to, STORY_END)).toEqual([3, 2, 1]);
    // In all, the game now has less than its share, and without the repair it had exactly its share.
    expect(hadIn(order, 0, STORY_END)).toEqual([9, 10, 5]);
    expect(hadIn(story(false).order, 0, STORY_END)).toEqual([12, 8, 4]);
    const [had] = hadIn(order, 0, STORY_END);
    const [without] = hadIn(machine(SHARES, STORY_END, null).order, 0, STORY_END);
    expect(NOTES.lost).toEqual([
      `The game had ${had} of ${STORY_END} min.`,
      `Without a pause, it gets ${without}.`,
    ]);
    // At this moment, the times in the picture are the same.
    const price = model(at("But the pause is not paid back.")).drawing;
    expect(JOBS.map((job) => textOf(price, `time ${job}`))).toEqual(["9 min", "10 min", "5 min"]);
  });

  test.prop([tried])("say in the last step what is true", (p) => {
    const { game, video, backup, minute } = p;
    const { caption } = scene.frame(scene.duration - 0.001, { game, video, backup, minute });
    const { order, counts } = machine(p, OWN_END + 1, null);
    const now = Object.values(counts[minute] ?? {});
    const smallest = now.filter((count) => count === Math.min(...now)).length;
    const isFirst = minute === OWN_END && game === 3 && video === 2 && backup === 1;
    const expected = isFirst
      ? "Click a name: its share changes."
      : minute === 0
        ? "All start at 0: the game goes first."
        : smallest === 3
          ? "Equal counts: the shares are exact."
          : smallest === 2
            ? `Two are equal: the ${order[minute]} goes next.`
            : `The ${order[minute]} is furthest behind.`;
    expect(caption).toBe(expected);
    expect(textOf(model(p).drawing, `next ${order[minute]}`)).toBe("next");
  });
});

describe("a click", () => {
  test.prop([tried])("gives a job its next share, or goes on by one minute", (p) => {
    for (const [, { areas }] of formsOf(p)) {
      expect(areas.map(({ set }) => Object.keys(set ?? {}))).toEqual([
        ["game"],
        ["video"],
        ["backup"],
        ["minute"],
      ]);
      for (const [i, [job, name]] of [
        ["game", "Game"],
        ["video", "Video"],
        ["backup", "Backup"],
      ].entries()) {
        const after = { 1: 2, 2: 3, 3: 1 }[p[job as Job]] ?? 0;
        expect(areas[i]).toMatchObject({
          label: `${name}: share ${after}`,
          set: { [job as Job]: after },
        });
      }
      expect(areas[3]).toMatchObject(
        p.minute === OWN_END
          ? { label: "Start again", set: { minute: 0 } }
          : { label: "Next minute", set: { minute: p.minute + 1 } },
      );
    }
  });

  it("can set each share that the note names", () => {
    const ranges = scene.controls.filter(({ key }) => JOBS.includes(key as Job));
    expect(ranges).toMatchObject(JOBS.map((key) => ({ key, min: 1, max: 3 })));
    expect(NOTES.own).toEqual(["A new run without a pause.", "A share can be 1, 2 or 3."]);
  });

  it("has its places as soon as a person can come to the last step", () => {
    const { start } = scene.steps.find(({ id }) => id === "try") ?? { start: 0 };
    const { controls } = scene.frame(start, {});
    expect(controls.length).toBe(4);
    expect(model(atTime(start)).drawing.areas.length).toBe(4);
  });

  it("has a place only at the question and in the last step", () => {
    for (let shot = 0; shot < shotOf("own"); shot += 0.25) {
      const labels = model({ ...TRY, own: 0, shot }).drawing.areas.map(({ label }) => label);
      expect(labels).toEqual(shot === shotOf("ask") ? ["The game", "The backup"] : []);
    }
  });
});
