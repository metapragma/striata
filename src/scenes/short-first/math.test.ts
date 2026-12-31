import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type FirstParams, model, type Tone } from "./math";
import { NAMES } from "./math/draw";
import { FILM, NOTES, shotOf } from "./math/film";
import { TALL, WIDE, xOf, yOf } from "./math/form";
import {
  averageOf,
  END,
  JOBS,
  type Job,
  movedUp,
  ORDERS,
  type Order,
  orderAt,
  PLANS,
  type Plan,
  placeOf,
  type Row,
  RUN_IDS,
  type RunId,
  rowsOf,
  runnersOf,
  SWAPS,
  swapHelps,
  timeOf,
  WORK,
  type Work,
} from "./math/run";
import { scene } from "./scene";

const sum = (numbers: readonly number[]): number => numbers.reduce((a, b) => a + b, 0);
const minutes = fc.integer({ min: 1, max: 9 });
const work: fc.Arbitrary<Work> = fc.record({ video: minutes, photo: minutes, mail: minutes });
const order = fc.constantFrom(...ORDERS);
const timesOf = (plan: Plan, own: Work = WORK) => rowsOf(plan, own).map(timeOf);
const queue = (own: Order): Plan => ({ order: own, rule: "queue" });

describe("the queue", () => {
  test.prop([order, work])("lets a job wait for the work of all jobs before it", (own, w) => {
    // The other way: the sums of the work, without the minutes.
    expect(timesOf(queue(own), w)).toEqual(
      own.map((_, i) => sum(own.slice(0, i + 1).map((job) => w[job]))),
    );
  });

  test.prop([order, work, fc.constantFrom(1, 2)])(
    "changes only two times if two neighbours swap",
    (own, w, place) => {
      const after = movedUp(own, place);
      const timeIn = (one: Order, job: Job | undefined) =>
        timesOf(queue(one), w)[one.indexOf(job ?? "video")] ?? 0;
      const [above, below] = [own[place - 1], own[place]] as const;
      for (const job of JOBS) {
        const change = timeIn(after, job) - timeIn(own, job);
        // The one that goes up does not wait for the other one any more, and the other way round.
        const expected =
          job === below ? -w[above ?? "video"] : job === above ? w[below ?? "video"] : 0;
        expect(change).toBe(expected);
      }
    },
  );

  test.prop([order, work])("is the best one if no swap helps, and only then", (own, w) => {
    const averages = ORDERS.map((one) => averageOf(rowsOf(queue(one), w)));
    const mine = averageOf(rowsOf(queue(own), w));
    expect(Math.abs(mine - Math.min(...averages)) < 1e-9).toBe(!swapHelps(own, w));
    if (swapHelps(own, w)) {
      const better = [1, 2].map((place) => averageOf(rowsOf(queue(movedUp(own, place)), w)));
      expect(Math.min(...better)).toBeLessThan(mine);
    }
  });
});

/** All ways to put `a` times the one job and `b` times the other job in a row. */
const mixesOf = (a: number, b: number): string[] =>
  a === 0 || b === 0
    ? ["a".repeat(a) + "b".repeat(b)]
    : [
        ...mixesOf(a - 1, b).map((rest) => `a${rest}`),
        ...mixesOf(a, b - 1).map((rest) => `b${rest}`),
      ];

describe("a job that comes late", () => {
  const few = fc.integer({ min: 1, max: 6 });

  test.prop([few, few, fc.integer({ min: 0, max: 5 })])(
    "gets the smallest average of all ways, if the one with the least time left goes first",
    (video, photo, comes) => {
      fc.pre(comes < video);
      const plan: Plan = { order: ["video", "photo"], rule: "least left", comes: { photo: comes } };
      const own = averageOf(rowsOf(plan, { ...WORK, video, photo }));
      const others = mixesOf(video - comes, photo).map(
        (way) => (comes + way.lastIndexOf("a") + 1 + way.lastIndexOf("b") + 1) / 2,
      );
      expectClose(own, Math.min(...others));
    },
  );

  it("does not take the CPU if it needs as much time as the running job", () => {
    const plan: Plan = { order: ["video", "photo"], rule: "least left", comes: { photo: 3 } };
    // After 3 of 7 minutes, the video has 4 left, and the photo needs 4.
    expect(rowsOf(plan).map(timeOf)).toEqual([7, 8]);
  });

  test.prop([work, fc.integer({ min: 0, max: 8 })])("does not run before it comes", (w, comes) => {
    const plan: Plan = { order: ["video", "photo"], rule: "least left", comes: { photo: comes } };
    const first = runnersOf(plan, w).indexOf("photo");
    expect(first).toBeGreaterThanOrEqual(comes);
  });
});

describe("turns", () => {
  test.prop([order, work])("end when the other way of counting says", (own, w) => {
    // Before a job gets its last minute, each job before it had as many minutes, if it needs
    // them, and each job behind it had one less.
    const ends = own.map((job, i) =>
      sum(own.map((other, j) => Math.min(w[other], j <= i ? w[job] : w[job] - 1))),
    );
    expect(timesOf({ order: own, rule: "turns" }, w)).toEqual(ends);
  });

  test.prop([order, work])(
    "let each job start after one minute of each job before it",
    (own, w) => {
      const runners = runnersOf({ order: own, rule: "turns" }, w);
      expect(own.map((job) => runners.indexOf(job))).toEqual([0, 1, 2]);
    },
  );
});

const plan: fc.Arbitrary<Plan> = fc.oneof(
  fc.record({ order, rule: fc.constantFrom("queue", "turns", "least left") }),
  fc.constantFrom(...Object.values(PLANS)),
);

describe("a row", () => {
  test.prop([plan, work])("is the waiting and the own work, without a space", (own, w) => {
    const runners = runnersOf(own, w);
    for (const { job, from, to, pieces } of rowsOf(own, w)) {
      expect([pieces[0]?.from, pieces.at(-1)?.to]).toEqual([from, to]);
      for (const [i, one] of pieces.entries()) {
        expect(pieces[i + 1]?.from ?? to).toBe(one.to);
        expect(new Set(runners.slice(one.from, one.to))).toEqual(new Set([one.runner]));
      }
      const mine = pieces.filter(({ runner }) => runner === job);
      expect(sum(mine.map((one) => one.to - one.from))).toBe(w[job]);
    }
  });
});

describe("the data of the scene", () => {
  it("has all orders, and each step of the scene is a swap of two neighbours", () => {
    expect(new Set(ORDERS.map((own) => own.join())).size).toBe(6);
    expect(ORDERS.map(placeOf)).toEqual([0, 1, 2, 3, 4, 5]);
    for (const [i, own] of SWAPS.slice(1).entries()) {
      expect([1, 2].map((place) => movedUp(SWAPS[i] ?? own, place))).toContainEqual(own);
    }
    expect(sum(Object.values(WORK))).toBe(END);
  });
});

const AT_START: FirstParams = { shot: 0, run: 0, now: 0, who: 0, order: 0, turns: 0 };
const TRY: FirstParams = { ...AT_START, shot: shotOf("try"), now: END };
type Picture = Drawing<Tone>;
const formsOf = (p: FirstParams) =>
  [
    [WIDE, model(p).drawing],
    [TALL, model(p).tall],
  ] as const;

const atTime = (t: number) => scene.frame(t, {}).params as unknown as FirstParams;
/** All moments of the scene, as it plays. */
const moment = between(0, scene.duration - 0.001).map(atTime);
const tried = fc
  .record({ order: fc.nat(ORDERS.length - 1), turns: fc.nat(1) })
  .map((own): FirstParams => ({ ...TRY, ...own }));
const params = fc.oneof({ weight: 3, arbitrary: moment }, { weight: 1, arbitrary: tried });

const isTouched = (p: FirstParams): boolean => p.order + p.turns > 0;
/** The rows that the picture shows, if no swap is on its way. */
function shownRows(p: FirstParams): readonly Row[] {
  const id: RunId = RUN_IDS[p.run] ?? "swaps";
  return rowsOf(
    isTouched(p)
      ? { order: orderAt(p.order), rule: p.turns === 1 ? "turns" : "queue" }
      : id === "swaps"
        ? queue(SWAPS[FILM.at(p.shot).swap] ?? [])
        : PLANS[id],
  );
}
const nowOf = (p: FirstParams): number => (isTouched(p) ? END : p.now);
const isSwapping = (p: FirstParams): boolean =>
  !isTouched(p) && !Number.isInteger(FILM.at(p.shot).swap);
const surfacesOf = ({ surfaces, moving }: Picture) => [...surfaces, ...(moving?.surfaces ?? [])];
/** The blocks of the rows: the waiting and the work. The key of a block starts with its two jobs. */
const isBlock = (key: string): boolean => /^(video|photo|mail) (video|photo|mail) /.test(key);
const blocksIn = (picture: Picture) => surfacesOf(picture).filter(({ key }) => isBlock(key));
const boxIn = (outline: readonly (readonly [number, number])[]) => {
  const [xs, ys] = [outline.map(([x]) => x), outline.map(([, y]) => y)];
  return [Math.min(...xs), Math.max(...xs), (Math.min(...ys) + Math.max(...ys)) / 2] as const;
};

describe("the picture", () => {
  test.prop([params])("has a block for each piece, true to the time, up to now", (p) => {
    fc.pre(!isSwapping(p) && FILM.at(p.shot).seen > 0);
    const now = nowOf(p);
    for (const [form, picture] of formsOf(p)) {
      const wanted = shownRows(p).flatMap(({ job, pieces }, place) =>
        pieces
          .filter(({ from }) => from < now - 1e-6)
          .map(({ runner, from, to }) => ({
            tone: runner === job ? "work" : "wait",
            box: [xOf(form, from), xOf(form, Math.min(to, now)), yOf(form, place)] as const,
          })),
      );
      const seen = blocksIn(picture);
      for (const { tone, box } of wanted) {
        const near = seen.filter(
          (one) =>
            one.tone === tone &&
            boxIn(one.outline).every((x, i) => Math.abs(x - (box[i] ?? 0)) < 0.01),
        );
        expect(near).toHaveLength(1);
      }
      expect(seen.length - wanted.length).toBeLessThanOrEqual(now < 0.01 ? 3 : 0);
    }
  });

  test.prop([params])("has the work that is left directly behind the time now", (p) => {
    const { seen, known } = FILM.at(p.shot);
    fc.pre(!isSwapping(p) && seen > 0);
    const now = nowOf(p);
    for (const [form, picture] of formsOf(p)) {
      for (const { job, from, pieces } of shownRows(p)) {
        const done = sum(
          pieces
            .filter(({ runner }) => runner === job)
            .map((one) => Math.max(0, Math.min(one.to, now) - one.from)),
        );
        const left = WORK[job] - done;
        const found = picture.surfaces.find(({ key }) => key === `left ${job}`);
        if (known === 0) {
          expect(found).toBeUndefined();
        }
        if (known === 0 || left < 0.01) {
          continue;
        }
        if (now >= from) {
          const [start, end] = boxIn(found?.outline ?? []);
          expectClose(100 + start, 100 + xOf(form, now));
          expectClose(100 + end, 100 + xOf(form, now + left));
        }
      }
    }
  });

  test.prop([params])("has the time of a job beside its row as soon as it is done", (p) => {
    fc.pre(!isSwapping(p) && FILM.at(p.shot).seen > 0);
    for (const [form, picture] of formsOf(p)) {
      for (const [place, row] of shownRows(p).entries()) {
        const label = labelsOf(picture).find(({ key }) => key.startsWith(`time ${row.job}`));
        if (nowOf(p) >= row.to) {
          expect(label?.parts.map(({ text }) => text).join("")).toBe(String(timeOf(row)));
          expect(Math.abs((label?.at[1] ?? 0) - yOf(form, place))).toBeLessThan(form.thickness / 2);
        } else if (nowOf(p) < row.to - 0.5) {
          expect(label).toBeUndefined();
        }
      }
    }
  });

  test.prop([params])("is cream only for the average, and only when all jobs are done", (p) => {
    for (const [, picture] of formsOf(p)) {
      const cream = labelsOf(picture).filter(({ parts }) =>
        parts.some(({ tone }) => tone === "answer"),
      );
      expect(cream.every(({ key }) => key.startsWith("average "))).toBe(true);
      const { labels: _, moving: __, ...others } = picture;
      expect(JSON.stringify(others)).not.toContain('"answer"');
      if (!isSwapping(p) && cream.length > 0) {
        const rows = shownRows(p);
        expect(nowOf(p)).toBeGreaterThan(Math.max(...rows.map(({ to }) => to)) - 0.5);
        const average = Math.round(averageOf(rows) * 10) / 10;
        expect(cream.map(({ parts }) => parts[0]?.text)).toEqual([`Average ${average}`]);
      }
    }
  });

  test.prop([between(0.02, 0.98), fc.constantFrom(1, 2, 3)])(
    "moves only two rows in a swap, and all work keeps its length",
    (k, number) => {
      const shot =
        shotOf(["before", "first swap", "second swap", "third swap"][number] ?? "") - 1 + k;
      const own = { ...AT_START, now: END, shot };
      const [before, after] = [SWAPS[number - 1] ?? [], SWAPS[number] ?? []];
      for (const [form, picture] of formsOf(own)) {
        for (const job of JOBS) {
          const [left, right, y] = boxIn(boxesOf(picture, `${job} ${job} 0`));
          expectClose(100 + right - left, 100 + xOf(form, WORK[job]) - xOf(form, 0));
          if (before.indexOf(job) === after.indexOf(job)) {
            expectClose(100 + y, 100 + yOf(form, before.indexOf(job)));
          }
        }
        // The blocks of a row stay a row: each one starts where the one before it ends. Only in the
        // second swap, a wait in the row of the photo goes over another one.
        for (const job of number === 2 ? JOBS.filter((one) => one !== "photo") : JOBS) {
          const row = blocksIn(picture)
            .filter(({ key }) => key.startsWith(`${job} `))
            .map(({ outline }) => boxIn(outline))
            .sort((a, b) => a[0] - b[0]);
          for (const [i, [start]] of row.slice(1).entries()) {
            expectClose(100 + start, 100 + (row[i]?.[1] ?? 0));
          }
        }
      }
    },
  );

  it("moves a short wait over a long one, and the words of the long one are away", () => {
    const own = { ...AT_START, now: END, shot: shotOf("second swap") - 0.5 };
    for (const [, picture] of formsOf(own)) {
      const keys = surfacesOf(picture).map(({ key }) => key);
      expect(keys.indexOf("photo mail 0")).toBeGreaterThan(keys.indexOf("photo video 0"));
      expect(textOf(picture, "photo mail 0 words")).toBe("1");
      expect(textOf(picture, "photo video 0 words")).toBeUndefined();
    }
  });

  test.prop([between(0, 1), fc.constantFrom("first swap", "second swap", "third swap")])(
    "never has the name or the time of a row on that of another row",
    (k, shot) => {
      const own = { ...AT_START, now: END, shot: shotOf(shot) - k };
      for (const [, picture] of formsOf(own)) {
        const seen = [...picture.labels, ...(picture.moving?.labels ?? [])]
          .filter(({ strength }) => strength > 0.02)
          .sort((a, b) => a.at[1] - b.at[1]);
        for (const column of ["name ", "time "]) {
          const texts = seen.filter(({ key }) => key.startsWith(column));
          for (const [i, text] of texts.slice(1).entries()) {
            expect(text.at[1] - (texts[i]?.at[1] ?? 0)).toBeGreaterThan(text.size * 0.9);
          }
        }
      }
    },
  );

  const notesOnPills = (picture: Picture): readonly string[] => {
    const pills = picture.surfaces.filter(({ key }) => /^(who|button) /.test(key));
    return labelsOf(picture)
      .filter(({ key }) => key.startsWith("note "))
      .flatMap(({ key, at, size }) =>
        pills
          .filter((pill) => {
            const { right, top, bottom } = boxOf(picture, pill.key);
            return at[0] < right + 1 && at[1] + size / 2 > top && at[1] - size / 2 < bottom;
          })
          .map((pill) => `${key} on ${pill.key}`),
      );
  };
  const expectInOrder = (p: FirstParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture)).toEqual([]);
    }
  };

  it("stays inside of its edges, and no text lies on another one, as it plays", () => {
    for (let t = 0; t < scene.duration; t += 0.15) {
      expectInOrder(atTime(t));
    }
  });

  test.prop([tried])("stays inside of its edges for each choice of the person", expectInOrder);

  it("says the same numbers in both forms, each time when nothing moves", () => {
    const wordsOf = (picture: Picture) =>
      labelsOf(picture)
        .map(({ parts }) => parts.map(({ text }) => text).join(""))
        // In a short block, a phone has only room for the number.
        .map((text) => text.replace(/^(works|waits|left:|needs) /, ""))
        .join(" ");
    let rests = 0;
    for (let t = 0; t < scene.duration - 0.1; t += 0.1) {
      const own = atTime(t);
      if (JSON.stringify(own) === JSON.stringify(atTime(t + 0.1))) {
        const { drawing, tall } = model(own);
        expect(wordsOf(tall)).toBe(wordsOf(drawing));
        rests += 1;
      }
    }
    expect(rests).toBeGreaterThan(100);
  });

  test.prop([order])("has no numbers in the short blocks of turns", (own) => {
    for (const [, picture] of formsOf({ ...TRY, order: placeOf(own), turns: 1 })) {
      const words = labelsOf(picture)
        .filter(({ key }) => key.endsWith(" words"))
        .map(({ parts }) => parts[0]?.text);
      expect(words.every((text) => text !== "1")).toBe(true);
    }
  });

  it("has no part that comes or goes at once, from shot to shot", () => {
    for (const run of RUN_IDS.keys()) {
      const at = (shot: number) => model({ ...AT_START, run, now: END, shot }).drawing;
      expect(jumpsOf(at, FILM.names.length - 1)).toEqual([]);
    }
  });

  it("changes the run only when no row shows", () => {
    let { run: before } = atTime(0);
    for (let t = 0.04; t < scene.duration; t += 0.04) {
      const own = atTime(t);
      if (own.run !== before) {
        expect(blocksIn(model(own).drawing)).toEqual([]);
      }
      before = own.run;
    }
  });
});

const boxesOf = (picture: Picture, key: string) =>
  surfacesOf(picture).find((one) => one.key === key)?.outline ?? [];

describe("the words", () => {
  /** The last moment of each caption. */
  const last = new Map<string, FirstParams>();
  for (let t = 0; t < scene.duration; t += 0.05) {
    last.set(scene.frame(t, {}).caption, atTime(t));
  }
  const rowsAt = (words: string): readonly Row[] => {
    const own = last.get(words);
    if (own === undefined) {
      throw new Error(`No caption "${words}".`);
    }
    return shownRows(own);
  };
  const timeAt = (words: string, job: Job): number => {
    const row = rowsAt(words).find((one) => one.job === job);
    return row === undefined ? Number.NaN : timeOf(row);
  };

  it("say what a swap changes", () => {
    const before = "Now swap two neighbours.";
    const captions = [
      "Mail wins 4. Photo loses 1.",
      "Mail wins 7. Video loses 1.",
      "Photo wins 7. Video loses 4.",
    ];
    for (const [i, words] of captions.entries()) {
      const [, up = "", wins, down = "", loses] =
        /^(\w+) wins (\d+)\. (\w+) loses (\d+)\.$/.exec(words.toLowerCase()) ?? [];
      const old = captions[i - 1] ?? before;
      expect(timeAt(old, up as Job) - timeAt(words, up as Job)).toBe(Number(wins));
      expect(timeAt(words, down as Job) - timeAt(old, down as Job)).toBe(Number(loses));
    }
    expect(averageOf(rowsAt("The average is 10 minutes."))).toBe(10);
    expect(averageOf(rowsAt("Short first: no swap helps now."))).toBe(6);
  });

  it("say how long the jobs wait", () => {
    expect([WORK.mail, timeAt("The mail needs 1, but it waits 11.", "mail") - WORK.mail]).toEqual([
      1, 11,
    ]);
    expect(
      rowsAt("Both others wait for the video.")
        .slice(1)
        .map(({ pieces }) => pieces[0]?.runner),
    ).toEqual(["video", "video"]);
    const words = "The video waits only 1 minute.";
    expect(timeAt(words, "video") - WORK.video).toBe(1);
  });

  it("compare the average with the other way", () => {
    // The job that goes on, or the new one, waits until the other one is done.
    const goesOn = averageOf(rowsOf({ ...PLANS.mail, rule: "queue" }));
    const photoFirst = (WORK.video + WORK.photo + WORK.photo) / 2;
    const less = averageOf(rowsAt("The average is 4.5, not 5.5."));
    const small = averageOf(rowsAt("The average is 7, not 7.5."));
    expect([less, goesOn, small, photoFirst]).toEqual([4.5, 5.5, 7, 7.5]);
    expect(NOTES.goesOn[0]).toBe(`If the video goes on, it is ${goesOn}.`);
    expect(NOTES.photoFirst[0]).toBe(`If the photo goes first, it is ${photoFirst}.`);
  });

  it("say what is left when a job comes", () => {
    for (const [words, texts] of [
      ["The video has 3 left, the mail 1.", ["left: 3", "1"]],
      ["Who gets the CPU now?", ["left: 3", "needs 4"]],
    ] as const) {
      const { drawing } = model(last.get(words) ?? AT_START);
      const jobs = rowsAt(words).map(({ job }) => job);
      expect(jobs.map((job) => textOf(drawing, `left ${job} words`))).toEqual(texts);
    }
  });

  it("say that nobody knows the lengths only when the picture does not show them", () => {
    for (const words of ["Often, nobody knows the lengths.", "All can take turns of 1 minute."]) {
      for (const [, picture] of formsOf(last.get(words) ?? AT_START)) {
        expect(surfacesOf(picture).filter(({ key }) => key.startsWith("left "))).toEqual([]);
        expect(surfacesOf(picture).filter(({ key }) => key.startsWith("row "))).toHaveLength(3);
      }
    }
  });

  it("say what the turns change", () => {
    const first = rowsOf(queue(["video", "photo", "mail"]));
    const short = rowsOf(queue(["mail", "photo", "video"]));
    const startOf = (rows: readonly Row[], job: Job) =>
      rows.find((row) => row.job === job)?.pieces.find(({ runner }) => runner === job)?.from;
    const soon = "The mail starts after 2, not 11.";
    expect([startOf(rowsAt(soon), "mail"), startOf(first, "mail")]).toEqual([2, 11]);
    expect(NOTES.waited[1]).toContain("11 minutes");
    expect([averageOf(rowsAt("The average is 8, not 10.")), averageOf(first)]).toEqual([8, 10]);
    expect(NOTES.best[0]).toBe(`Short first, it is only ${averageOf(short)}.`);
  });

  test.prop([order, fc.integer({ min: 2, max: 9 })])(
    "say that turns make the average larger if all jobs are equal",
    (own, length) => {
      const equal = { video: length, photo: length, mail: length };
      const [turns, one] = (["turns", "queue"] as const).map((rule) =>
        averageOf(rowsOf({ order: own, rule }, equal)),
      );
      expect(turns).toBeGreaterThan(one ?? 0);
    },
  );

  it("name an average that the person can find in the last step", () => {
    const averages = ORDERS.map((own) => averageOf(rowsOf(queue(own))));
    expect(NOTES.aim[0]).toBe(`Find the order with the average ${Math.min(...averages)}.`);
  });

  it("answer the person", () => {
    const words = "The video: it has only 3 left.";
    // The time does not go on while the picture says this.
    expect(last.get(words)?.now).toBe(4);
    let t = scene.duration;
    while (t > 0 && scene.frame(t, {}).caption !== words) {
      t -= 0.1;
    }
    const at = (who: number) => scene.frame(t, who === 0 ? {} : { who }).caption;
    expect([0, 1, 2].map(at)).toEqual([
      "The video: it has only 3 left.",
      "Right, it has only 3 left.",
      "No: the video has only 3 left.",
    ]);
  });

  test.prop([tried])("tell in the last step what the picture shows", (p) => {
    const { caption } = scene.frame(scene.duration - 0.001, { order: p.order, turns: p.turns });
    const average = textOf(model(p).drawing, `average ${/[\d.]+\d|\d/.exec(caption)?.[0]}`);
    if (!isTouched(p)) {
      expect(caption).toBe("Click a job: it goes one place up.");
      return;
    }
    expect(average).toBeDefined();
    if (p.turns === 0) {
      const best = Math.min(...ORDERS.map((own) => averageOf(rowsOf(queue(own)))));
      const isBest = averageOf(rowsOf(queue(orderAt(p.order)))) === best;
      expect(caption.endsWith(isBest ? "No swap can help now." : "A swap can still help.")).toBe(
        true,
      );
    }
  });
});

describe("a click", () => {
  test.prop([tried])("moves a job one place up, or changes the turns", (p) => {
    const own = orderAt(p.order);
    for (const [, { areas }] of formsOf(p)) {
      expect(areas.map(({ label, set, pressed }) => [label, set, pressed ?? false])).toEqual([
        ...[1, 2].map((place) => [
          `${NAMES[own[place] ?? "video"]}: one place up`,
          { order: placeOf(movedUp(own, place)) },
          false,
        ]),
        ["Take turns", { turns: 1 - p.turns }, p.turns === 1],
      ]);
    }
  });

  test.prop([tried, fc.constantFrom(0, 1)])("goes back with a second press", (p, i) => {
    const after = { ...p, ...model(p).drawing.areas[i]?.set };
    const { areas } = model(after).drawing;
    expect(after.order).not.toBe(p.order);
    // The same button is there, so a person who uses the keyboard keeps the place.
    expect(areas[i]?.key).toBe(model(p).drawing.areas[i]?.key);
    expect(areas[i]?.set).toEqual({ order: p.order });
  });

  it("can bring each order to the best one", () => {
    for (const start of ORDERS.keys()) {
      let own = start;
      for (let i = 0; i < 3; i++) {
        const { areas } = model({ ...TRY, order: own }).drawing;
        const next = areas.flatMap(({ set }) => ("order" in set ? [Number(set.order)] : []));
        const averages = [own, ...next].map((place) => averageOf(rowsOf(queue(orderAt(place)))));
        own = [own, ...next][averages.indexOf(Math.min(...averages))] ?? own;
      }
      expect(averageOf(rowsOf(queue(orderAt(own))))).toBe(6);
    }
  });

  it("has its places as soon as a person can come to the last step", () => {
    // The start of a step is the time to which its button goes.
    const { start } = scene.steps.find(({ id }) => id === "try") ?? { start: 0 };
    for (const [, { areas }] of formsOf(atTime(start))) {
      expect(areas).toHaveLength(3);
    }
  });

  it("has a place only at the question and in the last step", () => {
    for (let shot = 0; shot < shotOf("try"); shot += 0.25) {
      for (const [, { areas }] of formsOf({ ...AT_START, shot })) {
        expect(areas.map(({ label }) => label)).toEqual(
          shot === shotOf("ask") ? ["The video", "The photo"] : [],
        );
      }
    }
  });
});
