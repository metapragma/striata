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
import { model, type StopParams, type Tone } from "./math";
import { FILM, NOTES, shotOf } from "./math/film";
import { placeOf, TALL, WIDE } from "./math/form";
import {
  END,
  type Habit,
  HOLDERS,
  type Holder,
  KERNEL,
  longestAway,
  type Piece,
  PROGRAMS,
  type Program,
  piecesOf,
  RUN_IDS,
  RUNS,
  type Rules,
  type RunId,
  rulesOf,
  TIMER,
} from "./math/run";
import { scene } from "./scene";

/**
 * The same machine one more time, one millisecond after the other. It knows nothing about
 * pieces: at each tick, it asks who has the CPU and if this must change now.
 */
function holdersOf({ timer, habits, key }: Rules): readonly Holder[] {
  const ticks: Holder[] = [];
  const sinceCall = { music: 0, game: 0 };
  const alive = { music: true, game: true };
  let program: Program = "music";
  let kernelLeft = KERNEL;
  let onCpu = 0;
  const goesNext = () => {
    const other = program === "music" ? "game" : "music";
    program = alive[other] ? other : program;
  };
  for (let time = 0; time < END; time++) {
    if (kernelLeft === 0) {
      const habit: Habit = habits[program];
      const isCall = habit.kind === "calls" && sinceCall[program] === habit.every;
      const isError = habit.kind === "breaks in" && sinceCall[program] === habit.after;
      const isKey = key === time && onCpu > 0;
      const isRing = timer !== null && onCpu === timer;
      if (isCall || isError || isKey || isRing) {
        kernelLeft = KERNEL;
        onCpu = 0;
        if (isCall) {
          sinceCall[program] = 0;
        }
        if (isError) {
          alive[program] = false;
        }
        if (isCall || isError || !isKey) {
          goesNext();
        }
      }
    }
    if (kernelLeft > 0) {
      ticks.push("kernel");
      kernelLeft -= 1;
    } else {
      ticks.push(program);
      sinceCall[program] += 1;
      onCpu += 1;
    }
  }
  return ticks;
}
const holderAt = (pieces: readonly Piece[], time: number): Holder | undefined =>
  pieces.find(({ from, to }) => from <= time && time < to)?.holder;
const ticksOf = (pieces: readonly Piece[]) =>
  Array.from({ length: END }, (_, time) => holderAt(pieces, time + 0.5));

const length = fc.integer({ min: 1, max: 15 });
const habit: fc.Arbitrary<Habit> = fc.oneof(
  length.map((every) => ({ kind: "calls", every }) as const),
  fc.constant({ kind: "loops" } as const),
);
/** At most one program breaks in: without a program, nothing is left to run. */
const rules: fc.Arbitrary<Rules> = fc.record({
  timer: fc.option(length),
  habits: fc.record({
    music: habit,
    game: fc.oneof(
      habit,
      length.map((after) => ({ kind: "breaks in", after }) as const),
    ),
  }),
  key: fc.option(fc.integer({ min: 0, max: END })),
});

describe("the CPU", () => {
  test.prop([rules])("has the same holder at each time as a machine with ticks", (own) => {
    expect(ticksOf(piecesOf(own))).toEqual(holdersOf(own));
  });

  test.prop([rules])("has exactly one holder at each time", (own) => {
    const pieces = piecesOf(own);
    expect(pieces[0]?.from).toBe(0);
    for (const [i, { from, to, holder }] of pieces.entries()) {
      expect(to).toBeGreaterThan(from);
      const next = pieces[i + 1];
      if (next === undefined) {
        expect(to).toBeGreaterThanOrEqual(END);
      } else {
        expect(next.from).toBe(to);
        // Only the kernel gives the CPU to a program, and each program gives it to the kernel.
        expect((next.holder === "kernel") !== (holder === "kernel")).toBe(true);
      }
    }
  });

  test.prop([rules, length])(
    "comes back to the kernel in time with a timer, whatever the programs do",
    (own, timer) => {
      const long = longestAway(piecesOf({ ...own, timer }));
      expect(long.to - long.from).toBeLessThanOrEqual(timer);
    },
  );

  test.prop([fc.constantFrom(...PROGRAMS), length])(
    "never comes back from a loop without a timer and without a ring",
    (program, every) => {
      const calls: Habit = { kind: "calls", every };
      const habits = { music: calls, game: calls, [program]: { kind: "loops" } as const };
      const pieces = piecesOf({ timer: null, habits, key: null });
      expect(pieces.at(-1)).toMatchObject({ holder: program, to: Number.POSITIVE_INFINITY });
    },
  );
});

/** The holders of a run. For the kernel: what brought it back. */
const orderOf = (run: RunId) =>
  piecesOf(RUNS[run]).map(({ holder, cause }) => (cause === null ? holder : cause));

describe("the runs of the scene", () => {
  it("show what the captions say", () => {
    expect(orderOf("calm").slice(0, 7)).toEqual([
      "start",
      "music",
      "call",
      "game",
      "key",
      "game",
      "call",
    ]);
    expect(orderOf("stuck")).toEqual(["start", "music", "call", "game"]);
    expect(orderOf("timer")).toEqual([
      "start",
      "music",
      "call",
      "game",
      "timer",
      "music",
      "call",
      "game",
      "timer",
      "music",
    ]);
    // The timer is on, but it has no time to ring.
    expect(orderOf("breaks in").slice(0, 7)).toEqual([
      "start",
      "music",
      "call",
      "game",
      "error",
      "music",
      "call",
    ]);
    expect(orderOf("breaks in").filter((name) => name === "game")).toHaveLength(1);
    expect(new Set(orderOf("both"))).toEqual(new Set(["start", "music", "game", "call"]));
  });

  it("start again only when no piece of the run before shows", () => {
    let { run: before } = scene.frame(0, {}).params;
    // The change of a run takes 0.05 s.
    for (let t = 0.04; t < scene.duration; t += 0.04) {
      const { params } = scene.frame(t, {});
      if (params.run !== before) {
        expect(partsOf(model(params as unknown as StopParams).drawing)).toEqual([]);
      }
      before = params.run;
    }
  });
});

const AT_START: StopParams = { shot: 0, run: 0, now: 0, who: 0, off: 0, music: 0, game: 0 };
const TRY: StopParams = {
  ...AT_START,
  shot: shotOf("try"),
  run: RUN_IDS.indexOf("both"),
  now: END,
};
type Picture = Drawing<Tone>;
const formsOf = (p: StopParams) =>
  [
    [WIDE, model(p).drawing],
    [TALL, model(p).tall],
  ] as const;

/** All moments of the scene, as it plays. */
const moment = between(0, scene.duration - 0.001).map(
  (t) => scene.frame(t, {}).params as unknown as StopParams,
);
const bit = fc.nat(1);
const tried = fc
  .record({ off: bit, music: bit, game: bit })
  .map((own): StopParams => ({ ...TRY, ...own }));
const params = fc.oneof({ weight: 3, arbitrary: moment }, { weight: 1, arbitrary: tried });

const choiceOf = ({ off, music, game }: Pick<StopParams, "off" | "music" | "game">) => ({
  off: off === 1,
  music: music === 1,
  game: game === 1,
});
/** The rules of the run that the picture shows, and the run. */
const shownRules = (p: StopParams): Rules =>
  p.off + p.music + p.game > 0 ? rulesOf(choiceOf(p)) : RUNS[RUN_IDS[p.run] ?? "calm"];
const shownRun = (p: StopParams): readonly Piece[] => piecesOf(shownRules(p));
const nowOf = (p: StopParams): number => (p.off + p.music + p.game > 0 ? END : p.now);
/** The pieces up to now. None, while one run goes and another one comes. */
const startedOf = (p: StopParams): readonly Piece[] =>
  FILM.at(p.shot).past > 0 ? shownRun(p).filter(({ from }) => from < nowOf(p)) : [];

const partsOf = ({ surfaces }: Picture) =>
  surfaces.filter(({ key }) => HOLDERS.some((holder) => key.startsWith(`${holder} `)));

describe("the picture", () => {
  test.prop([params])("has a piece for each holder, true to the time", (p) => {
    const run = startedOf(p);
    for (const [form, picture] of formsOf(p)) {
      const parts = partsOf(picture);
      const seen = run.filter(({ holder }) => holder !== "kernel" || FILM.at(p.shot).kernel > 0);
      expect(parts.map(({ key }) => key)).toEqual(seen.map((own) => `${own.holder} ${own.from}`));
      for (const { holder, from, to } of seen) {
        const { outline } = parts.find(({ key }) => key === `${holder} ${from}`) ?? { outline: [] };
        const [xs, ys] = [outline.map(([x]) => x), outline.map(([, y]) => y)];
        expectClose(100 + Math.min(...xs), 100 + placeOf(form, from));
        expectClose(100 + Math.max(...xs), 100 + placeOf(form, Math.min(to, nowOf(p), END)));
        // At its first moment, a piece is only as high as its round corner.
        expect(Math.min(...ys)).toBeGreaterThanOrEqual(
          form.row[holder] - form.thickness / 2 - 1e-9,
        );
        expect(Math.max(...ys)).toBeLessThanOrEqual(form.row[holder] + form.thickness / 2 + 1e-9);
      }
    }
  });

  test.prop([moment])("has the CPU at the time now, in the row of its holder", (p) => {
    for (const [form, { dots }] of formsOf(p)) {
      const [cpu, ...others] = dots;
      expect(others).toEqual([]);
      if (cpu === undefined) {
        expect(Math.min(p.now, END - p.now, FILM.at(p.shot).past)).toBeLessThan(0.01);
        continue;
      }
      expectClose(100 + cpu.at[0], 100 + placeOf(form, p.now));
      const own = shownRun(p).find(({ from, to }) => from <= p.now && p.now < to);
      // A half millisecond after a handover, the CPU has come to its new row.
      if (own !== undefined && (p.now - own.from > 0.5 || own.from === 0)) {
        expectClose(100 + cpu.at[1], 100 + form.row[own.holder]);
      }
    }
  });

  test.prop([params])("is cream only for the timer: while it runs, and where it rings", (p) => {
    const started = startedOf(p);
    const rings = started.filter(({ cause }) => cause === "timer");
    // The kernel sets the timer each time, so it runs while a program has the CPU.
    const waits = shownRules(p).timer === null ? [] : started.filter((one) => one.cause === null);
    for (const [form, picture] of formsOf(p)) {
      const cream = picture.lines.filter(({ tone }) => tone === "answer");
      const [upright, level] = [true, false].map((is) =>
        cream
          .map(({ points: [a, b] }) => [a ?? [0, 0], b ?? [0, 0]] as const)
          .filter(([a, b]) => (a[0] === b[0] && a[1] !== form.row.kernel) === is),
      );
      expect(upright?.map(([a]) => a[0])).toEqual(rings.map(({ from }) => placeOf(form, from)));
      for (const { from, to } of waits) {
        const [left, right] = [placeOf(form, from), placeOf(form, Math.min(to, nowOf(p)))];
        const own = (level ?? []).filter(([a, b]) => a[0] >= left - 1e-9 && b[0] <= right + 1e-9);
        if (own.length === 0) {
          // On a phone, the words of the longest time can need the whole line.
          expect([to - from, form]).toEqual([
            longestAway(started).to - longestAway(started).from,
            TALL,
          ]);
          expect(textOf(picture, "how long")).toBeDefined();
          continue;
        }
        expectClose(100 + Math.min(...own.map(([a]) => a[0])), 100 + left);
        expectClose(100 + Math.max(...own.map(([, b]) => b[0])), 100 + right);
      }
      if (waits.length === 0) {
        expect(level).toEqual([]);
      }
      const words = labelsOf(picture).filter(({ parts }) =>
        parts.some(({ tone }) => tone === "answer"),
      );
      // Above each ring, and at the end of the line while it grows.
      expect(new Set(words.map(({ parts }) => parts[0]?.text)).size).toBeLessThanOrEqual(1);
      const names = words.map(({ key }) => key).filter((key) => key !== "timer");
      expect(names).toEqual(rings.map(({ from }) => `cause ${from}`));
      expect(waits.length > 0 || words.length === 0).toBe(true);
      const { lines: _, labels: __, ...others } = picture;
      expect(JSON.stringify(others)).not.toContain('"answer"');
    }
  });

  test.prop([params])("has a line in the row of the kernel only for the timer", (p) => {
    for (const [form, { lines }] of formsOf(p)) {
      const level = lines.filter(({ points }) => points.every(([, y]) => y === form.row.kernel));
      expect(level.filter(({ tone }) => tone !== "answer")).toEqual([]);
    }
  });

  test.prop([params])("says above each piece of the kernel what brought it back", (p) => {
    const back = startedOf(p).filter(
      ({ cause, from }) => cause !== null && cause !== "start" && from + 0.5 < nowOf(p),
    );
    for (const [form, picture] of formsOf(p)) {
      for (const { cause, from } of back) {
        expect(textOf(picture, `cause ${from}`)).toBe(cause);
        const { at } = labelsOf(picture).find(({ key }) => key === `cause ${from}`) ?? {
          at: [0, 0],
        };
        expect(Math.abs(at[0] - placeOf(form, from))).toBeLessThan(0.5);
      }
    }
  });

  /** A note stands beside the pills or below them, not on them. */
  const notesOnPills = (picture: Picture): readonly string[] => {
    const pills = picture.surfaces.filter(({ key }) => /^(who|button) /.test(key));
    return labelsOf(picture)
      .filter(({ key }) => key.startsWith("note "))
      .flatMap(({ key, at, size }) =>
        pills
          .map((pill) => [pill.key, boxOf(picture, pill.key)] as const)
          .filter(
            ([, { right, top, bottom }]) =>
              at[0] < right + 1 && at[1] + size / 2 > top && at[1] - size / 2 < bottom,
          )
          .map(([pill]) => `${key} on ${pill}`),
      );
  };

  const expectInOrder = (p: StopParams) => {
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
      expectInOrder(scene.frame(t, {}).params as unknown as StopParams);
    }
  });

  test.prop([tried])("stays inside of its edges for each choice of the person", expectInOrder);

  it("has a space between the rows", () => {
    for (const { row, thickness } of [WIDE, TALL]) {
      expect(row.music - row.kernel).toBeGreaterThan(thickness);
      expect(row.game - row.music).toBeGreaterThan(thickness);
    }
  });

  test.prop([params])("says the same in both forms", (p) => {
    const [wide, tall] = formsOf(p).map(([, picture]) =>
      labelsOf(picture)
        .filter(({ strength, key }) => strength > 0.02 && key !== "cpu" && key !== "timer")
        .map(({ parts }) => parts.map(({ text }) => text).join(""))
        .join(" "),
    );
    expect(tall).toBe(wide);
  });

  it("has no part that comes or goes at once, from shot to shot", () => {
    for (const run of RUN_IDS.keys()) {
      const at = (shot: number) => model({ ...AT_START, run, now: 6, shot }).drawing;
      expect(jumpsOf(at, FILM.names.length - 1)).toEqual([]);
    }
  });
});

describe("the time without the kernel", () => {
  test.prop([tried])("has its greatest length as words, or the words that there is no end", (p) => {
    // From the machine with ticks: the longest row of ticks without the kernel.
    const choice = choiceOf(p);
    const long = Math.max(
      ...holdersOf(rulesOf(choice))
        .map((holder) => (holder === "kernel" ? "|" : "."))
        .join("")
        .split("|")
        .map((part) => part.length),
    );
    const endless = choice.off && (choice.music || choice.game);
    for (const [, picture] of formsOf(p)) {
      expect(textOf(picture, "how long")).toBe(endless ? "no end" : `${long} ms`);
    }
  });

  it("has these words only when it is over, and the kernel does not run only while a program runs", () => {
    for (let t = 0; t < scene.duration; t += 0.1) {
      const own = scene.frame(t, {}).params as unknown as StopParams;
      const now = holderAt(shownRun(own), Math.min(own.now, END - 0.01));
      for (const [, picture] of formsOf(own)) {
        if (textOf(picture, "how long") !== undefined) {
          const over = startedOf(own).filter(
            ({ holder, to }) => holder !== "kernel" && to <= own.now,
          );
          const lengths = over.map(({ from, to }) => `${to - from} ms`);
          expect(lengths).toContain(textOf(picture, "how long"));
        }
        if (textOf(picture, "away") !== undefined) {
          expect(now).not.toBe("kernel");
          expect(own.now).toBeGreaterThan(KERNEL);
        }
      }
    }
  });
});

describe("the words", () => {
  const end = scene.duration - 0.001;
  const caption = (own: Partial<StopParams>) => scene.frame(end, own).caption;

  it("tell in the last step what the picture shows, for each choice", () => {
    for (const [off, music, game] of [0, 1].flatMap((a) =>
      [0, 1].flatMap((b) => [0, 1].map((c) => [a, b, c] as const)),
    )) {
      const words = caption({ off, music, game });
      const ticks = holdersOf(rulesOf(choiceOf({ off, music, game })));
      const last = ticks.at(-1);
      const alone = ticks.lastIndexOf("kernel") < END / 2 ? last : null;
      if (off + music + game === 0) {
        expect(words).toBe("Both call. Now change a rule.");
        expect(startedOf(TRY).filter(({ cause }) => cause === "timer")).toEqual([]);
      } else if (alone === "music" || alone === "game") {
        expect(words).toBe(`No ring: the ${alone} keeps the CPU.`);
      } else if (off === 1) {
        expect(words).toBe("It works, because both call.");
      } else if (music + game === 2) {
        expect(words).toBe("Both loop, and both still run.");
        expect(ticks.filter((one) => one === "music").length).toBeGreaterThan(KERNEL);
        expect(ticks.filter((one) => one === "game").length).toBeGreaterThan(KERNEL);
      } else {
        expect(words).toBe(`After ${TIMER} ms, the kernel is back.`);
      }
    }
  });

  it("answer the person", () => {
    const { end: stop } = scene.steps.find(({ id }) => id === "loop") ?? { end: 0 };
    const at = (who: number) => {
      for (let t = stop - 7.5; t > 0; t -= 0.1) {
        const { caption: words, question } = scene.frame(t, who === 0 ? {} : { who });
        if (question === null && !/restart|empty/.test(words)) {
          return words;
        }
      }
      return "";
    };
    expect([0, 1, 2, 3].map(at)).toEqual([
      "Nobody, if no device rings.",
      "No: the kernel does not run.",
      "No: the music does not run.",
      "Right, if no device rings.",
    ]);
  });

  it("speak about something that the picture shows at that moment", () => {
    /** The picture at the last moment of each caption. */
    const last = new Map<string, StopParams>();
    for (let t = 0; t < scene.duration; t += 0.05) {
      const { caption: words, params: own } = scene.frame(t, {});
      last.set(words, own as unknown as StopParams);
    }
    const lastOf = (words: string): StopParams => {
      const own = last.get(words);
      if (own === undefined) {
        throw new Error(`No caption "${words}".`);
      }
      return own;
    };
    /** What happened last, and who has the CPU. */
    const seenAt = (words: string) => {
      const own = lastOf(words);
      const started = startedOf(own);
      const cause = started.findLast((one) => one.cause !== null)?.cause;
      return [cause, holderAt(started, own.now - 0.01)];
    };
    expect(seenAt("It is code. It needs the CPU, too.")).toEqual(["start", "kernel"]);
    expect(seenAt("While the music runs, it does not.")).toEqual(["start", "music"]);
    expect(seenAt("The music calls the kernel.")).toEqual(["call", "kernel"]);
    expect(seenAt("Now the kernel picks the game.")).toEqual(["call", "game"]);
    expect(seenAt("You press a key: a device rings.")).toEqual(["key", "kernel"]);
    expect(seenAt("It runs in a loop without an end.")).toEqual(["call", "game"]);
    expect(seenAt("Who can take the CPU back?")).toEqual(["call", "game"]);
    expect(seenAt("Then it lets the program run.")).toEqual(["call", "game"]);
    expect(seenAt(`After ${TIMER} ms, the timer rings.`)).toEqual(["timer", "kernel"]);
    expect(seenAt("But only the kernel may do that.")).toEqual(["error", "kernel"]);

    const bothRun = startedOf(lastOf("The game loops, and both still run."));
    expect(bothRun.filter(({ holder }) => holder === "game").length).toBeGreaterThan(1);
    expect(bothRun.filter(({ holder }) => holder === "music").length).toBeGreaterThan(1);
    const { drawing } = model(lastOf("So the kernel ends the game."));
    expect(textOf(drawing, "ended")).toBe("ended");
    for (const words of [
      "While the music runs, it does not.",
      "The row of the kernel stays empty.",
    ]) {
      expect(textOf(model(lastOf(words)).drawing, "away")).toBe("does not run");
    }
  });

  it("have a condition beside the question and beside the answer", () => {
    const at = (shot: string, now: number) =>
      formsOf({ ...AT_START, run: RUN_IDS.indexOf("stuck"), now, shot: shotOf(shot) });
    for (const [, picture] of at("who", 18)) {
      expect(textOf(picture, "note none 0")).toBe(NOTES.none[0]);
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["The kernel", { who: 1 }],
        ["The music", { who: 2 }],
        ["Nobody", { who: 3 }],
      ]);
      // The condition stands beside the answers or below them, not on them.
      const [note] = labelsOf(picture).filter(({ key }) => key === "note none 0");
      const last = boxOf(picture, "who 2");
      expect(
        note !== undefined && (note.at[0] > last.right + 3 || note.at[1] > last.bottom + 3),
      ).toBe(true);
    }
    for (const [, picture] of [...at("nobody", 20), ...at("empty", END)]) {
      expect(textOf(picture, "note none 0")).toBe(NOTES.none[0]);
    }
  });
});

describe("a click", () => {
  test.prop([tried])("changes the rule of its name, and a second click takes it back", (p) => {
    const names = [
      ["Timer off", "off"],
      ["Music loops", "music"],
      ["Game loops", "game"],
    ] as const;
    for (const [, { areas }] of formsOf(p)) {
      expect(areas.map(({ label, set, pressed }) => [label, set, pressed])).toEqual(
        names.map(([words, name]) => [words, { [name]: 1 - p[name] }, p[name] === 1]),
      );
    }
  });

  it("has its places as soon as a person can come to the last step", () => {
    const { start } = scene.steps.find(({ id }) => id === "try") ?? { start: 0 };
    // The start of a step is the time to which its button goes.
    const own = scene.frame(start, {}).params as unknown as StopParams;
    for (const [, { areas }] of formsOf(own)) {
      expect(areas).toHaveLength(3);
    }
  });

  it("has a place only at the question and in the last step", () => {
    for (let shot = 0; shot < shotOf("try"); shot += 0.25) {
      for (const [, { areas }] of formsOf({ ...AT_START, shot })) {
        expect(areas).toHaveLength(shot === shotOf("who") ? 3 : 0);
      }
    }
  });
});
