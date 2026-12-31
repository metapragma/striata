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
import { type LevelParams, model, type Tone } from "./math";
import { LEVEL_NAMES } from "./math/draw";
import { FILM, NOTES, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { blocksAt, runOf } from "./math/moment";
import {
  type Job,
  LIFT,
  levelOf,
  minutesOf,
  OWN_END,
  OWN_LIFT,
  ownPlan,
  type Plan,
  RECOUNT,
  STORY,
} from "./math/run";
import { scene } from "./scene";

const runnersOf = (plan: Plan) =>
  minutesOf(plan)
    .slice(0, plan.until)
    .map(({ runner }) => runner);

/** The minutes of a job in a part of a run. */
const minutesIn = (runners: readonly (string | null)[], id: string) =>
  runners.filter((runner) => runner === id).length;

/**
 * The other way to find a level: no queues and no counts, only the list of all minutes. Null: the
 * job is not there. While a break starts the count again, a job with breaks never uses up a level.
 */
function levelFrom({ countsAllFrom, lifts }: Plan, runners: readonly (string | null)[]) {
  return ({ id, comes, work, breaks }: Job, minute: number): number | null => {
    if (minute < comes || minutesIn(runners.slice(0, minute), id) >= work) {
      return null;
    }
    const since = Math.max(comes, ...lifts.filter((lift) => lift <= minute));
    const count = minutesIn(runners.slice(since, minute), id);
    return breaks === true && minute < countsAllFrom ? 0 : count < 2 ? 0 : count < 5 ? 1 : 2;
  };
}

const UNTIL = 24;
const jobs: fc.Arbitrary<readonly Job[]> = fc
  .array(
    fc.record({
      comes: fc.nat(12),
      work: fc.oneof(fc.integer({ min: 1, max: 9 }), fc.constant(Number.POSITIVE_INFINITY)),
      breaks: fc.boolean(),
    }),
    { minLength: 1, maxLength: 5 },
  )
  .map((all) => all.map((job, i) => ({ ...job, id: `job ${i}` })));
const lifts = fc.uniqueArray(fc.integer({ min: 1, max: UNTIL - 1 }), { maxLength: 3 });
const plan: fc.Arbitrary<Plan> = fc.record({
  jobs,
  lifts,
  countsAllFrom: fc.oneof(
    fc.constant(0),
    fc.constant(Number.POSITIVE_INFINITY),
    fc.integer({ min: 1, max: UNTIL - 1 }),
  ),
  until: fc.constant(UNTIL),
});
const countsAll = plan.map((own): Plan => ({ ...own, countsAllFrom: 0 }));

describe("the levels", () => {
  test.prop([plan])("give each minute to a job of the highest level", (own) => {
    const runners = runnersOf(own);
    const levelAt = levelFrom(own, runners);
    for (const [minute, runner] of runners.entries()) {
      const here = own.jobs.map((job) => levelAt(job, minute)).filter((level) => level !== null);
      const job = own.jobs.find(({ id }) => id === runner);
      expect(job === undefined).toBe(here.length === 0);
      if (job !== undefined) {
        expect(levelAt(job, minute)).toBe(Math.min(...here));
      }
    }
  });

  test.prop([plan])("let the jobs of one level take turns", (own) => {
    const runners = runnersOf(own);
    const levelAt = levelFrom(own, runners);
    for (const [minute, runner] of runners.entries()) {
      const job = own.jobs.find(({ id }) => id === runner);
      if (job === undefined) {
        continue;
      }
      const level = levelAt(job, minute);
      const lastTime = Math.max(job.comes - 1, runners.slice(0, minute).lastIndexOf(job.id));
      // No other job was on this level for all this time and did not get a minute.
      const waited = own.jobs.filter(
        (other) =>
          other.id !== job.id &&
          runners.slice(lastTime, minute + 1).every((id, i) => {
            return id !== other.id && levelAt(other, lastTime + i) === level;
          }),
      );
      expect(lastTime < 0 ? [] : waited).toEqual([]);
    }
  });

  test.prop([countsAll])("show the CPU time since the last lift, if all minutes count", (own) => {
    const runners = runnersOf(own);
    for (const [minute, { after }] of minutesOf(own).entries()) {
      for (const job of own.jobs) {
        const state = after.get(job.id);
        const since = Math.max(job.comes, ...own.lifts.filter((lift) => lift <= minute));
        if (state === undefined || state.done) {
          continue;
        }
        expect(state.counted).toBe(minutesIn(runners.slice(since, minute), job.id));
        expect(state.used).toBe(minutesIn(runners.slice(0, minute), job.id));
      }
    }
  });

  test.prop([countsAll])("do not depend on the breaks, if all minutes count", (own) => {
    const without = { ...own, jobs: own.jobs.map((job) => ({ ...job, breaks: false })) };
    expect(runnersOf(own)).toEqual(runnersOf(without));
  });

  test.prop([jobs, fc.nat(6)])(
    "let a job with breaks stay at the top, if a break starts the count again",
    (others, comes) => {
      const quiet = others.map((job) => ({ ...job, breaks: false }));
      const game: Job = { id: "game", comes, work: Number.POSITIVE_INFINITY, breaks: true };
      const own: Plan = {
        jobs: [...quiet, game],
        lifts: [],
        countsAllFrom: Number.POSITIVE_INFINITY,
        until: 60,
      };
      const run = minutesOf(own);
      expect(run.every(({ after }) => (after.get("game")?.counted ?? 0) === 0)).toBe(true);
      // The other jobs get only their two minutes at the top. After that, all minutes are its own.
      for (const { id } of quiet) {
        const afterGame = run.slice(comes, own.until).filter(({ runner }) => runner === id).length;
        expect(afterGame).toBeLessThanOrEqual(2);
      }
    },
  );

  test.prop([fc.integer({ min: 1, max: 9 }), fc.integer({ min: 0, max: 20 })])(
    "put only a long job far down",
    (work, minute) => {
      const own: Plan = {
        jobs: [{ id: "one", comes: 0, work }],
        lifts: [],
        countsAllFrom: 0,
        until: 21,
      };
      const state = minutesOf(own)[minute]?.after.get("one");
      const lowest = work <= 2 ? 0 : work <= 5 ? 1 : 2;
      if (state?.done === false) {
        expect(levelOf(state.counted)).toBeLessThanOrEqual(lowest);
      }
    },
  );

  it("let many short jobs stop the ones at the bottom, until a lift", () => {
    const usedAt = (own: Plan, minute: number) => minutesOf(own)[minute]?.after.get("video")?.used;
    const mails = Array.from({ length: 9 }, (_, i) => ({
      id: `mail ${i}`,
      comes: LIFT + i,
      work: 1,
    }));
    const busy = { ...STORY, jobs: [...STORY.jobs.filter(({ comes }) => comes < LIFT), ...mails] };
    expect(usedAt({ ...busy, lifts: [] }, STORY.until)).toBe(usedAt(busy, 17));
    expect(usedAt(busy, STORY.until)).toBeGreaterThan(usedAt(busy, LIFT) ?? 0);
  });
});

const AT_START: LevelParams = {
  shot: 0,
  now: 0,
  own: 0,
  start: 0,
  minute: OWN_END,
  countsAll: 0,
  lifts: 0,
};
const TRY: LevelParams = { ...AT_START, shot: shotOf("own"), now: STORY.until, own: 1 };
type Picture = Drawing<Tone>;
const formsOf = (p: LevelParams) =>
  [
    [WIDE, model(p).drawing],
    [TALL, model(p).tall],
  ] as const;
const atTime = (t: number) => scene.frame(t, {}).params as unknown as LevelParams;
const moment = between(0, scene.duration - 0.001).map(atTime);
const tried = fc
  .record({ minute: fc.nat(OWN_END), countsAll: fc.nat(1), lifts: fc.nat(1) })
  .map((own): LevelParams => ({ ...TRY, ...own }));
const params = fc.oneof({ weight: 3, arbitrary: moment }, { weight: 1, arbitrary: tried });
const planOf = (p: LevelParams) => ownPlan(p.countsAll === 1, p.lifts === 1);
/** The states of the jobs at the start of a minute. In the story, only for a whole minute at rest. */
const statesOf = (p: LevelParams) =>
  p.own === 1 ? runOf(planOf(p))[p.minute]?.after : runOf(STORY)[p.now]?.after;

/** The seconds between two looks at the picture, times 40. */
const EVERY = 4;

describe("the picture", () => {
  test.prop([params])("has each job on the level of its count, below its used minutes", (p) => {
    const film = FILM.at(p.shot);
    fc.pre(
      p.own === 1
        ? film.seen === 1
        : Number.isInteger(p.now) && p.now !== RECOUNT && p.now !== LIFT,
    );
    for (const [, picture] of formsOf(p)) {
      for (const [id, { counted, used, done }] of statesOf(p) ?? []) {
        const column = id.split(" ")[0] ?? "";
        const isShown = film.placed[column as "video"] === 1 && !(id === "mail" && p.now > 16);
        if (!isShown || (id.includes(" ") && (done || p.now === LIFT))) {
          continue;
        }
        const bars = picture.surfaces.filter(({ key }) => key.startsWith(`used ${id} `));
        expect(bars).toHaveLength(counted);
        const block = picture.surfaces.find(({ key }) =>
          ["waits", "works"].some((state) => key === `${state} ${id}`),
        );
        expect(block === undefined).toBe(done);
        const box = block === undefined ? null : boxOf(picture, block.key);
        const level = boxOf(picture, `level ${levelOf(counted)}`);
        if (box !== null) {
          expect(box.top).toBeGreaterThanOrEqual(level.top);
          expect(box.bottom).toBeLessThanOrEqual(level.bottom);
          for (const { key } of bars) {
            expect(boxOf(picture, key).bottom).toBeLessThan(box.top);
          }
        }
        expect(textOf(picture, `time ${column}`)).toBe(`${used} min`);
      }
    }
  });

  test.prop([between(0, STORY.until)])(
    "counts a minute as soon as the job has worked it",
    (now) => {
      for (const { id, used, state } of blocksAt(STORY, FILM.at(0), now)) {
        const runners = runnersOf(STORY).slice(0, Math.floor(now) + 1);
        const isOn = runners.length > now && runners.at(-1) === id;
        const all = minutesIn(runners, id);
        expect(used).toBeGreaterThanOrEqual(isOn ? all - 1 : all);
        expect(used).toBeLessThanOrEqual(all);
        // In a break, nothing of the minute is left.
        if (state.break > 0) {
          expect(used).toBe(all);
        }
      }
    },
  );

  it("shows a job that works at each rest, but not before the start and at the lift", () => {
    for (let now = 1; now <= STORY.until; now++) {
      const working = blocksAt(STORY, FILM.at(0), now).filter(({ state }) => state.works === 1);
      expect([now, working.length]).toEqual([now, [18, 19, LIFT].includes(now) ? 0 : 1]);
    }
  });

  test.prop([params])("shows the CPU time of a job only while its block is there", (p) => {
    const { drawing } = model(p);
    for (const { key } of labelsOf(drawing).filter((label) => /^time /.test(label.key))) {
      const column = key.split(" ")[1];
      expect(
        drawing.surfaces.some(
          (surface) => surface.key.split(" ")[1] === column && !surface.key.startsWith("level"),
        ),
      ).toBe(true);
    }
  });

  test.prop([tried])("marks the job that gets the next minute", (p) => {
    const next = runnersOf(planOf(p))[p.minute];
    for (const [, picture] of formsOf(p)) {
      const bright = picture.surfaces.filter(({ key }) => key.startsWith("works "));
      expect(bright.map(({ key }) => key)).toEqual(next === undefined ? [] : [`works ${next}`]);
    }
  });

  it("shows each break of the game, while a break sets the count to zero", () => {
    for (let minute = 0; minute < STORY.until; minute++) {
      const breaks = blocksAt(STORY, FILM.at(0), minute + 0.75).filter(({ state }) => {
        return state.break === 1;
      });
      const isIn = runnersOf(STORY)[minute] === "game" && minute < RECOUNT;
      expect(breaks.map(({ id }) => id)).toEqual(isIn ? ["game"] : []);
    }
  });

  it("changes to the run of the person only while no job shows", () => {
    const { start } = scene.steps.at(-1) ?? { start: 0 };
    const film = Array.from({ length: 200 }, (_, i) => atTime(start - 0.25 + i * 0.005));
    const changes = film.flatMap(({ shot, own }, i) => {
      const before = film[i - 1];
      return before === undefined || before.own === own ? [] : [[before.shot, shot]];
    });
    expect(changes).toHaveLength(1);
    for (const shot of changes.flat()) {
      expect(FILM.at(shot).seen).toBeLessThan(0.01);
    }
  });

  test.prop([params])("has at most one job that works", (p) => {
    for (const [, picture] of formsOf(p)) {
      const works = picture.surfaces.filter(
        ({ key, strength }) => /^works /.test(key) && strength > 0.5,
      );
      expect(works.length).toBeLessThanOrEqual(1);
    }
  });

  test.prop([between(0, STORY.until), fc.constantFrom(...FILM.names)])(
    "gives each job one state, or two on the way between them",
    (now, name) => {
      for (const { state } of blocksAt(STORY, FILM.at(shotOf(name)), now)) {
        expectClose(
          Object.values(state).reduce((a, b) => a + b, 0),
          1,
        );
        expect(Object.values(state).every((k) => k >= 0)).toBe(true);
      }
    },
  );

  it("has nothing that comes or goes at once, as it plays", () => {
    const end = (scene.steps.at(-1)?.start ?? 0) - 1;
    expect(jumpsOf((place) => model(atTime(place * EVERY)).drawing, end / EVERY)).toEqual([]);
  });

  const notesOnPills = (picture: Picture): readonly string[] => {
    const pills = picture.surfaces.filter(({ key }) => /^(start|button) /.test(key));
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
  const expectInOrder = (p: LevelParams) => {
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

  test.prop([params])("says the same words in both forms", (p) => {
    const wordsIn = (picture: Picture) =>
      labelsOf(picture)
        .map(({ parts }) => parts.map(({ text }) => text).join(""))
        .join(" ");
    expect(wordsIn(model(p).tall)).toBe(wordsIn(model(p).drawing));
  });
});

describe("the words", () => {
  /** The last moment of each caption. */
  const last = new Map<string, number>();
  for (let t = 0; t < scene.duration; t += 0.05) {
    last.set(scene.frame(t, {}).caption, t);
  }
  const at = (words: string): LevelParams => {
    const t = last.get(words);
    if (t === undefined) {
      throw new Error(`No caption "${words}".`);
    }
    return atTime(t);
  };
  const stateAt = (words: string, id: string) =>
    runOf(STORY)[Math.floor(at(words).now)]?.after.get(id);
  const levelAt = (words: string, id: string) => {
    const state = stateAt(words, id);
    if (state === undefined) {
      throw new Error(`There is no "${id}" at "${words}".`);
    }
    return LEVEL_NAMES[levelOf(state.counted)];
  };

  it("say where a job is", () => {
    expect(levelAt("So each new job starts at the top.", "video")).toBe("Top");
    expect(stateAt("After 2 minutes, it leaves the top.", "video")?.used).toBe(2);
    expect(levelAt("After 2 minutes, it leaves the top.", "video")).toBe("Middle");
    expect(stateAt("After 5, it is at the bottom.", "video")?.used).toBe(5);
    expect(levelAt("After 5, it is at the bottom.", "video")).toBe("Bottom");
    expect(levelAt("A mail comes. It starts at the top.", "mail")).toBe("Top");
    expect(stateAt("The mail is done at the top.", "mail")).toEqual({
      counted: 1,
      used: 1,
      done: true,
    });
    expect(levelAt("At the top, like each new job.", "photo")).toBe("Top");
    expect(levelAt("After 2, it goes to the middle.", "photo")).toBe("Middle");
    const middle = "It is done after 4, in the middle.";
    expect(stateAt(middle, "photo")).toEqual({ counted: 4, used: 4, done: true });
    expect([levelAt(middle, "photo"), levelAt(middle, "video")]).toEqual(["Middle", "Bottom"]);
    // It did not wait: it came four minutes before.
    expect(at(middle).now - (STORY.jobs.find(({ id }) => id === "photo")?.comes ?? 0)).toBe(4);
  });

  it("tell the trick and its repair", () => {
    const used = "It used 5 minutes, and is still up.";
    expect(stateAt("But a break sets the count to 0.", "game")).toEqual({
      counted: 0,
      used: 1,
      done: false,
    });
    const { drawing } = model(at(used));
    expect(textOf(drawing, "time game")).toBe("5 min");
    expect(boxOf(drawing, "works game").bottom).toBeLessThan(boxOf(drawing, "level 0").bottom);
    // The video had five minutes when the game came, and it still has five.
    expect(textOf(drawing, "time video")).toBe("5 min");
    expect(NOTES.nothing[0]).toBe("The video did not get a minute");
    expect(runnersOf(STORY).slice(10, RECOUNT)).toEqual(Array(5).fill("game"));
    const all = "Better: count all minutes it used.";
    expect([levelAt(all, "game"), levelAt(all, "video")]).toEqual(["Bottom", "Bottom"]);
    expect(runnersOf(STORY).slice(RECOUNT, 17)).toEqual(["video", "game"]);
  });

  it("tell why there is a lift", () => {
    expect(
      runnersOf(STORY)
        .slice(17, LIFT)
        .every((id) => id?.startsWith("mail")),
    ).toBe(true);
    for (const id of ["video", "game"]) {
      expect(levelAt("The two at the bottom only wait.", id)).toBe("Bottom");
      expect(runOf(STORY)[LIFT]?.before.get(id)?.counted).toBe(6);
      expect(runOf(STORY)[LIFT]?.after.get(id)?.counted).toBe(0);
    }
    expect(FILM.at(at("The two at the bottom only wait.").shot).lift).toBe(0);
    expect(FILM.at(at("So now and then, we lift all jobs.").shot).lift).toBe(1);
    expect(new Set(runnersOf(STORY).slice(LIFT))).toEqual(new Set(["video", "game", "mail 5"]));
  });

  it("answer the person", () => {
    const t = last.get("At the top, like each new job.") ?? 0;
    expect([0, 1, 2].map((start) => scene.frame(t, start === 0 ? {} : { start }).caption)).toEqual([
      "At the top, like each new job.",
      "At the top, like each new job.",
      "No: at the top, like each new job.",
    ]);
  });

  test.prop([tried])("say in the last step who is next, and why", (p) => {
    const { caption } = scene.frame(scene.duration - 0.001, {
      minute: p.minute,
      countsAll: p.countsAll,
      lifts: p.lifts,
    });
    const run = runnersOf(planOf(p));
    const minutes = run.slice(0, p.minute).filter((id) => id === "video").length;
    const states = [...(statesOf(p)?.values() ?? [])];
    if (p.minute === OWN_END) {
      expect(caption).toBe(
        `The video got ${minutes} of 10${p.countsAll + p.lifts === 0 ? ". Try a rule." : " minutes."}`,
      );
    } else if (p.lifts === 1 && p.minute === OWN_LIFT) {
      expect(caption).toBe("The lift: both start at the top.");
      expect(states.map(({ counted }) => counted)).toEqual([0, 0]);
    } else {
      const [a, b] = states.map(({ counted }) => levelOf(counted));
      expect(caption).toBe(
        `Next, the ${run[p.minute]}: ${a === b ? "it is its turn" : "it is higher up"}.`,
      );
    }
  });

  it("show in the last step that each rule helps the video", () => {
    const got = (all: boolean, lift: boolean) =>
      runnersOf(ownPlan(all, lift)).filter((id) => id === "video").length;
    expect([got(false, false), got(false, true), got(true, false), got(true, true)]).toEqual([
      2, 4, 5, 5,
    ]);
    // The lift does not help if all minutes count, and only then a note says so.
    for (const [countsAll, lifts] of [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ] as const) {
      const { tall } = model({ ...TRY, countsAll, lifts });
      const helps = got(countsAll === 1, true) > got(countsAll === 1, false);
      const says = textOf(tall, "note own 1") === NOTES.noMails[1];
      expect(says).toBe(lifts === 1 && !helps);
    }
  });
});

describe("a click", () => {
  test.prop([tried])("goes on by one minute, or changes a rule", (p) => {
    for (const [, { areas }] of formsOf(p)) {
      expect(areas.map(({ label, set, pressed }) => [label, set, pressed])).toEqual([
        p.minute === OWN_END
          ? ["Start again", { minute: 0 }, undefined]
          : ["Next minute", { minute: p.minute + 1 }, undefined],
        ["Count all", { countsAll: 1 - p.countsAll }, p.countsAll === 1],
        ["Lift at 5 min", { lifts: 1 - p.lifts }, p.lifts === 1],
      ]);
    }
  });

  it("has its places as soon as a person can come to the last step", () => {
    const { start } = scene.steps.find(({ id }) => id === "try") ?? { start: 0 };
    expect(model(atTime(start)).drawing.areas).toHaveLength(3);
  });

  it("has a place only at the question and in the last step", () => {
    for (let shot = 0; shot < shotOf("own"); shot += 0.25) {
      const labels = model({ ...AT_START, shot }).drawing.areas.map(({ label }) => label);
      expect(labels).toEqual(shot === shotOf("ask") ? ["At the top", "In the middle"] : []);
    }
  });
});
