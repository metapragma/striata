import { fc, test } from "@fast-check/vitest";
import { isValidElement } from "react";
import { describe, expect, it } from "vitest";
import { expectClose } from "../test/approx";
import { anyNumber, between, real } from "../test/arbitraries";
import { linear } from "../timeline/easing";
import type { Overrides } from "../timeline/takeover";
import { defineScene } from "./define";
import type {
  Beat,
  Control,
  ParamSpec,
  Scene,
  SceneDefinition,
  SceneStep,
  SliderControl,
  StageOptions,
} from "./types";

type Params = { readonly x: number; readonly y: number };

function definition(control: Control): SceneDefinition<Params, Params> {
  return {
    id: "test-scene",
    title: "Test scene",
    source: null,
    params: { x: { initial: 0, control }, y: { initial: 1 } },
    steps: [
      { id: "first", duration: 2, to: { x: 4 }, caption: "First.", formula: (m) => `x = ${m.x}` },
      { id: "second", duration: 2, to: { y: 3 }, caption: "Second." },
    ],
    model: (params) => params,
    View: () => null,
  };
}

const CONTROL: SliderControl = { kind: "slider", label: "x", min: 0, max: 10, step: 0.1 };

describe("defineScene", () => {
  it("gives the steps with their start times, and the controls", () => {
    const scene = defineScene(definition(CONTROL));
    expect(scene.duration).toBe(4);
    expect(scene.steps).toEqual([
      { id: "first", start: 0, still: 1.6, end: 2, title: null },
      { id: "second", start: 2, still: 3.6, end: 4, title: null },
    ]);
    expect(scene.controls).toEqual([{ key: "x", initial: 0, ...CONTROL }]);
  });

  it("gives the words and the formula of the step at a time", () => {
    const scene = defineScene(definition(CONTROL));
    expect(scene.frame(2, {})).toMatchObject({
      stepIndex: 1,
      params: { x: 4, y: 1 },
      caption: "Second.",
      formula: null,
    });
    expect(scene.frame(0, {})).toMatchObject({ stepIndex: 0, caption: "First.", formula: "x = 0" });
  });

  it("uses a value from the person only for a parameter with a control", () => {
    const scene = defineScene(definition(CONTROL));
    expect(scene.frame(0, { x: 7, y: 9 }).params).toEqual({ x: 7, y: 1 });
    expect(scene.frame(0, { x: 99 }).params).toEqual({ x: 10, y: 1 });
  });

  it("gives the same frame object for the same moment and the same overrides", () => {
    const scene = defineScene(definition(CONTROL));
    const overrides = { x: 1 };
    expect(scene.frame(1, overrides)).toBe(scene.frame(1, overrides));
    expect(scene.frame(1, overrides)).not.toBe(scene.frame(1.5, overrides));
  });

  it("refuses a control without a valid range", () => {
    expect(() => defineScene(definition({ ...CONTROL, min: 5, max: 1 }))).toThrow(/min < max/);
    expect(() => defineScene(definition({ ...CONTROL, step: 0 }))).toThrow(/step > 0/);
  });
});

// ---- Scenes for the tests below ---------------------------------------------

/** The scene of the tests above with other steps. x has a slider from 0 to 10. y has no control. */
function withSteps(
  steps: readonly SceneStep<Params, Params>[],
  id = "test-scene",
): SceneDefinition<Params, Params> {
  return { ...definition(CONTROL), id, steps };
}

const NoPicture = () => null;

/**
 * One parameter for each kind of control, and two parameters without a
 * control. The kinds are mixed, so that a wrong order shows.
 */
const KIND_PARAMS = {
  mark: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 8, sticky: true } },
  speed: { initial: 2, control: { kind: "slider", label: "Speed", min: -5, max: 5, step: 0.5 } },
  plain: { initial: 7 },
  on: { initial: 0, snap: true, control: { kind: "toggle", label: "On" } },
  pick: {
    initial: 1,
    snap: true,
    control: { kind: "choice", label: "Pick", options: ["a", "b", "c"] },
  },
  mode: {
    initial: 0,
    snap: true,
    control: { kind: "choice", label: "Mode", options: ["x", "y"] },
  },
  level: { initial: 3, snap: true },
  soft: {
    initial: 2,
    snap: true,
    control: { kind: "choice", label: "Soft", options: ["p", "q", "r", "s"] },
  },
  guess: {
    initial: -1,
    snap: true,
    control: { kind: "answer", label: "How many?", min: 0, max: 30 },
  },
  drag: { initial: 0, control: { kind: "direct", min: -2, max: 6 } },
  loose: { initial: 1, control: { kind: "direct", min: 1, max: 4, sticky: false } },
  count: {
    initial: 10,
    snap: true,
    control: { kind: "answer", label: "Count?", min: 10, max: 20 },
  },
} as const satisfies Record<string, ParamSpec>;

type KindKey = keyof typeof KIND_PARAMS;
type Kinds = { readonly [K in KindKey]: number };

// The lists below are written by hand. They do not read KIND_PARAMS, so that
// an expectation does not come from the same data as the scene.

/** All parameters, in their order in the definition. */
const PARAM_ORDER = [
  "mark",
  "speed",
  "plain",
  "on",
  "pick",
  "mode",
  "level",
  "soft",
  "guess",
  "drag",
  "loose",
  "count",
] as const satisfies readonly KindKey[];

/** The parameters with a control, in the order of the parameters. */
const CONTROL_ORDER = [
  "mark",
  "speed",
  "on",
  "pick",
  "mode",
  "soft",
  "guess",
  "drag",
  "loose",
  "count",
] as const satisfies readonly KindKey[];

const ANSWER_KEYS = ["guess", "count"] as const satisfies readonly KindKey[];

const INITIAL: Kinds = {
  mark: 0,
  speed: 2,
  plain: 7,
  on: 0,
  pick: 1,
  mode: 0,
  level: 3,
  soft: 2,
  guess: -1,
  drag: 0,
  loose: 1,
  count: 10,
};

/**
 * The smallest and the largest value of each control: min and max for a
 * slider, an answer and a direct control, 0 and 1 for a toggle, 0 and the
 * last index for a choice.
 */
const RANGES: Readonly<Record<string, readonly [min: number, max: number]>> = {
  mark: [0, 8],
  speed: [-5, 5],
  on: [0, 1],
  pick: [0, 2],
  mode: [0, 1],
  soft: [0, 3],
  guess: [0, 30],
  drag: [-2, 6],
  loose: [1, 4],
  count: [10, 20],
};
/** The snap parameters with a control: only whole numbers have a meaning. */
const WHOLE: readonly string[] = ["mark", "on", "pick", "mode", "soft", "guess", "count"];

function kinds(
  steps: readonly SceneStep<Kinds, Kinds>[],
  id = "kinds-scene",
): SceneDefinition<Kinds, Kinds> {
  return {
    id,
    title: "Kinds of controls",
    source: null,
    params: KIND_PARAMS,
    steps,
    model: (params) => params,
    View: NoPicture,
  };
}

// ---- Random scenes ----------------------------------------------------------

type ControlKey = (typeof CONTROL_ORDER)[number];
type AnswerKey = (typeof ANSWER_KEYS)[number];

interface BeatShape {
  readonly duration: number;
  /** New values. Only the snap parameters get one, so each value is known for the whole beat. */
  readonly to: Partial<Kinds>;
  /** Null: the beat has no list of controls. */
  readonly controls: readonly ControlKey[] | null;
  /** Null: the beat asks no question. */
  readonly ask: AnswerKey | null;
}

interface StepShape {
  /** True: a plain step. Its one entry in `beats` holds its duration and its values. */
  readonly plain: boolean;
  readonly title: string | null;
  /** Null: the step has no list of controls. */
  readonly controls: readonly ControlKey[] | null;
  readonly beats: readonly BeatShape[];
}

/** A whole number. It can be out of the range of a control: the timeline has no range. */
const whole = fc.integer({ min: -3, max: 40 });

const snapValues: fc.Arbitrary<Partial<Kinds>> = fc.record(
  {
    mark: whole,
    on: whole,
    pick: whole,
    mode: whole,
    level: whole,
    soft: whole,
    guess: whole,
    count: whole,
  },
  { requiredKeys: [] },
);

/** Some controls in any order, or no list. */
const controlList = fc.option(fc.shuffledSubarray([...CONTROL_ORDER]));

/** Random steps: plain steps and steps with one to four beats. */
function shapesWith(duration: fc.Arbitrary<number>): fc.Arbitrary<StepShape[]> {
  const title = fc.option(fc.constantFrom("First part", "Second part"));
  const beat: fc.Arbitrary<BeatShape> = fc.record({
    duration,
    to: snapValues,
    controls: controlList,
    ask: fc.option(fc.constantFrom(...ANSWER_KEYS)),
  });
  const only: fc.Arbitrary<BeatShape> = fc.record({
    duration,
    to: snapValues,
    controls: fc.constant(null),
    ask: fc.constant(null),
  });
  return fc.array(
    fc.oneof(
      fc.record({
        plain: fc.constant(true),
        title,
        controls: controlList,
        beats: fc.tuple(only),
      }),
      fc.record({
        plain: fc.constant(false),
        title,
        controls: controlList,
        beats: fc.array(beat, { minLength: 1, maxLength: 4 }),
      }),
    ),
    { minLength: 1, maxLength: 5 },
  );
}

const shapes = shapesWith(between(0.05, 10));

/**
 * Durations in eighths of a second. Their sums are exact. So a test can ask
 * for the exact start time of a beat.
 */
const exactShapes = shapesWith(fc.integer({ min: 1, max: 80 }).map((n) => n / 8));

/** A position in a beat as a part of its duration, away from both ends. */
const inside = between(0.01, 0.99);

/** A position in a beat that is often its exact start. Never its end: the end belongs to the next beat. */
const fromStart = fc.oneof(fc.constant(0), between(0, 0.999));

const captionOf = (step: number, beat: number): string => `Step ${step}, beat ${beat}.`;

function sceneOf(list: readonly StepShape[], stage?: StageOptions): Scene {
  const steps = list.map((shape, i): SceneStep<Kinds, Kinds> => {
    const head = {
      id: `step-${i}`,
      ...(shape.title === null ? {} : { title: shape.title }),
      ...(shape.controls === null ? {} : { controls: shape.controls }),
    };
    const only = shape.beats[0];
    if (shape.plain && only !== undefined) {
      return { ...head, duration: only.duration, to: only.to, caption: captionOf(i, 0) };
    }
    return {
      ...head,
      beats: shape.beats.map(
        (beat, j): Beat<Kinds, Kinds> => ({
          duration: beat.duration,
          to: beat.to,
          caption: captionOf(i, j),
          ...(beat.controls === null ? {} : { controls: beat.controls }),
          ...(beat.ask === null ? {} : { ask: beat.ask }),
        }),
      ),
    };
  });
  const random = kinds(steps, "random-scene");
  return defineScene(stage === undefined ? random : { ...random, stage });
}

/** One beat of a random scene, or one plain step, with what the specification says about it. */
interface Moment {
  readonly step: number;
  readonly beat: number;
  readonly start: number;
  readonly end: number;
  /** The values of the timeline during the beat. */
  readonly directed: Readonly<Record<string, number>>;
  /** The keys of the controls that the person can use, in the order of the parameters. */
  readonly offered: readonly string[];
  readonly ask: string | null;
}

/** Walks the shapes in a plain loop. It does not use the code under test. */
function momentsOf(list: readonly StepShape[]): Moment[] {
  const moments: Moment[] = [];
  let start = 0;
  let directed: Record<string, number> = { ...INITIAL };
  list.forEach((shape, step) => {
    shape.beats.forEach((part, beat) => {
      const end = start + part.duration;
      // A snap value has its new value for the whole beat. A value that the beat does not name stays.
      directed = { ...directed };
      for (const [key, value] of Object.entries(part.to)) {
        if (value !== undefined) {
          directed[key] = value;
        }
      }
      // The list of the beat, else the list of the step, else all controls. The asked key too.
      const names: readonly string[] = part.controls ?? shape.controls ?? CONTROL_ORDER;
      const offered: string[] = [];
      for (const key of PARAM_ORDER) {
        if (names.includes(key) || key === part.ask) {
          offered.push(key);
        }
      }
      moments.push({ step, beat, start, end, directed, offered, ask: part.ask });
      start = end;
    });
  });
  return moments;
}

/**
 * The moment to which a link to a step goes. It is the start of the step. In the last one of two
 * or more steps, it is the first beat with a control, if this beat has no question.
 */
function stopOf(list: readonly StepShape[], step: number): number {
  const beats = momentsOf(list).filter((moment) => moment.step === step);
  const start = beats[0]?.start ?? Number.NaN;
  if (step === 0 || step < list.length - 1) {
    return start;
  }
  const free = beats.find(({ offered }) => offered.length > 0);
  return free === undefined || free.ask !== null ? start : free.start;
}

const timeIn = (moment: Moment, part: number): number =>
  moment.start + part * (moment.end - moment.start);

/**
 * A value of the person: in or near the ranges, or any number at all. A small
 * whole number occurs often: 0 and 1 are the values of a toggle, and 0 to 3
 * are the options of a choice.
 */
const personValue = fc.oneof(
  real(40),
  fc.integer({ min: -1, max: 4 }),
  anyNumber(),
  fc.constantFrom(Number.NaN, Infinity, -Infinity),
);

/**
 * Values of the person for some parameters, and sometimes for a name that is
 * no parameter. "toString" and "constructor" are names that every object has.
 * They are no parameters too.
 */
const anyOverrides: fc.Arbitrary<Overrides> = fc.dictionary(
  fc.constantFrom(...PARAM_ORDER, "unknown", "toString", "constructor"),
  personValue,
  { maxKeys: 15 },
);

/** The value of a parameter in the frame, by the rules for a value of the person. */
function expectedValue(key: string, moment: Moment, overrides: Overrides): number {
  const directed = moment.directed[key] ?? Number.NaN;
  const range = RANGES[key];
  const chosen = Object.hasOwn(overrides, key) ? overrides[key] : undefined;
  if (range === undefined || chosen === undefined || !moment.offered.includes(key)) {
    return directed;
  }
  if (Number.isNaN(chosen) || chosen === Infinity || chosen === -Infinity) {
    return directed;
  }
  const [min, max] = range;
  const inRange = chosen < min ? min : Math.min(chosen, max);
  return WHOLE.includes(key) ? Math.round(inRange) : inRange;
}

// ---- Steps and beats --------------------------------------------------------

describe("steps with beats", () => {
  const scene = defineScene(
    withSteps([
      {
        id: "a",
        title: "Alpha",
        beats: [
          { duration: 2, caption: "A one." },
          { duration: 3, caption: "A two." },
        ],
      },
      { id: "b", duration: 4, caption: "B." },
      {
        id: "c",
        title: "Gamma",
        beats: [
          { duration: 1, caption: "C one." },
          { duration: 2, caption: "C two." },
          { duration: 3, caption: "C three." },
        ],
      },
    ]),
  );

  it("lists one entry for each step, with its start, its end and its title", () => {
    expect(scene.steps).toEqual([
      { id: "a", start: 0, still: 0.6, end: 5, title: "Alpha" },
      { id: "b", start: 5, still: 5.6, end: 9, title: null },
      { id: "c", start: 9, still: 9.33333333333333, end: 15, title: "Gamma" },
    ]);
    expect(scene.duration).toBe(15);
  });

  it("gives the index of the step and the caption of the beat", () => {
    const at = (t: number) => {
      const { stepIndex, caption } = scene.frame(t, {});
      return { stepIndex, caption };
    };
    expect(at(0)).toEqual({ stepIndex: 0, caption: "A one." });
    expect(at(1.5)).toEqual({ stepIndex: 0, caption: "A one." });
    expect(at(2)).toEqual({ stepIndex: 0, caption: "A two." });
    expect(at(4.5)).toEqual({ stepIndex: 0, caption: "A two." });
    expect(at(5)).toEqual({ stepIndex: 1, caption: "B." });
    expect(at(8.5)).toEqual({ stepIndex: 1, caption: "B." });
    expect(at(9)).toEqual({ stepIndex: 2, caption: "C one." });
    expect(at(10)).toEqual({ stepIndex: 2, caption: "C two." });
    expect(at(11.5)).toEqual({ stepIndex: 2, caption: "C two." });
    expect(at(12)).toEqual({ stepIndex: 2, caption: "C three." });
    expect(at(15)).toEqual({ stepIndex: 2, caption: "C three." });
  });

  it("moves a value with the easing of the beat", () => {
    const square = (u: number) => u * u;
    const scene = defineScene(
      withSteps([
        {
          id: "s",
          beats: [
            { duration: 2, to: { x: 4 }, ease: square, caption: "One." },
            { duration: 2, to: { x: 8 }, ease: linear, caption: "Two." },
          ],
        },
        { id: "p", duration: 2, to: { x: 0 }, ease: square, caption: "Three." },
      ]),
    );
    const x = (t: number) => scene.frame(t, {}).params.x;
    expect(x(0)).toBe(0);
    // Half of the first beat. The square of 0.5 is 0.25, so x is a quarter of the way to 4.
    expect(x(1)).toBe(1);
    expect(x(2)).toBe(4);
    // A quarter of the second beat, with no easing: a quarter of the way from 4 to 8.
    expect(x(2.5)).toBe(5);
    expect(x(4)).toBe(8);
    // Half of the plain step: a quarter of the way from 8 to 0.
    expect(x(5)).toBe(6);
    expect(x(6)).toBe(0);
  });

  it("gives a plain step its title", () => {
    const titled = defineScene(
      withSteps([
        { id: "first", title: "The start", duration: 2, caption: "First." },
        { id: "second", duration: 2, caption: "Second." },
      ]),
    );
    expect(titled.steps).toEqual([
      { id: "first", start: 0, still: 0.6, end: 2, title: "The start" },
      { id: "second", start: 2, still: 2.6, end: 4, title: null },
    ]);
  });

  it("gives null as the title of a step with beats that has no title", () => {
    const untitled = defineScene(
      withSteps([
        {
          id: "first",
          beats: [
            { duration: 1, caption: "One." },
            { duration: 2, caption: "Two." },
          ],
        },
        { id: "second", title: "The end", beats: [{ duration: 4, caption: "Three." }] },
      ]),
    );
    expect(untitled.steps).toEqual([
      { id: "first", start: 0, still: 1 / 3, end: 3, title: null },
      { id: "second", start: 3, still: 3.6, end: 7, title: "The end" },
    ]);
    expect(untitled.duration).toBe(7);
  });

  test.prop([shapes])(
    "each step has the times of its beats, and the duration is the sum of all durations",
    (list) => {
      const scene = sceneOf(list);
      expect(scene.steps).toHaveLength(list.length);
      let start = 0;
      list.forEach((shape, i) => {
        const entry = scene.steps[i];
        expect(Object.keys(entry ?? {}).sort()).toEqual(["end", "id", "start", "still", "title"]);
        expect(entry?.id).toBe(`step-${i}`);
        expect(entry?.title).toBe(shape.title);
        expectClose(entry?.start ?? Number.NaN, stopOf(list, i));
        for (const beat of shape.beats) {
          start += beat.duration;
        }
        expectClose(entry?.end ?? Number.NaN, start);
      });
      expectClose(scene.duration, start);
    },
  );

  test.prop([shapes, inside])(
    "every beat of a step gives the index of that step and its own caption",
    (list, part) => {
      const scene = sceneOf(list);
      for (const moment of momentsOf(list)) {
        const frame = scene.frame(timeIn(moment, part), {});
        expect(frame.stepIndex).toBe(moment.step);
        expect(frame.caption).toBe(captionOf(moment.step, moment.beat));
      }
    },
  );
});

// ---- How a caption changes --------------------------------------------------

describe("a caption", () => {
  const captions = ["Look up 10.", "Look up 20.", "Look up 20.", "This is a join."];
  const beats = captions.map((caption) => ({ duration: 2, caption }));
  const steps: readonly SceneStep<Params, Params>[] = [
    { id: "a", beats: beats.slice(0, 2) },
    { id: "b", beats: beats.slice(2, 3) },
    { id: "c", beats: beats.slice(3) },
  ];
  const scene = defineScene(withSteps(steps));

  /** Each letter of the caption while the scene plays, with its strength. */
  const lettersAt = (own: Scene, t: number, overrides: Overrides = {}) => {
    const { caption, change } = own.frame(t, overrides);
    return [...caption].map((letter, i) => ({
      letter,
      strength: i < change.from ? 1 : change.comes * change.goes,
    }));
  };
  /** The words that a person sees with their full strength. */
  const readable = (t: number, own = scene): string =>
    lettersAt(own, t)
      .filter(({ strength }) => strength === 1)
      .map(({ letter }) => letter)
      .join("");
  const strengthAt = (t: number): number => lettersAt(scene, t).at(-1)?.strength ?? Number.NaN;

  it("goes softly at the end of its time, and then the next one comes softly", () => {
    expect(scene.frame(5.99, {}).caption).toBe("Look up 20.");
    expect(scene.frame(6, {}).caption).toBe("This is a join.");
    expect([5.6, 6, 6.6, 7].map(strengthAt)).toEqual([1, 0, 1, 1]);
    expectClose(strengthAt(5.8), 0.5);
    expectClose(strengthAt(6.3), 0.5);
  });

  it("keeps the words at its start that are also in the caption beside it", () => {
    expect([1.5, 1.8, 2, 2.6].map((t) => readable(t))).toEqual([
      "Look up 10.",
      "Look up ",
      "Look up ",
      "Look up 20.",
    ]);
  });

  it("does not keep one word alone", () => {
    const own = defineScene(
      withSteps([
        { id: "a", duration: 2, caption: "The page is full." },
        { id: "b", duration: 2, caption: "The sign moves." },
      ]),
    );
    expect([1.8, 2, 2.3].map((t) => readable(t, own))).toEqual(["", "", ""]);
  });

  it("stands still when the next beat has the same words, and at both ends of the scene", () => {
    expect([0, 3.9, 4, 4.1, 8].map((t) => readable(t))).toEqual([
      "Look up 10.",
      "Look up 20.",
      "Look up 20.",
      "Look up 20.",
      "This is a join.",
    ]);
  });

  it("changes in the same way with values of the person", () => {
    expect(scene.frame(6.2, { x: 1 }).change).toEqual(scene.frame(6.2, {}).change);
  });

  it("compares the words with those that the page shows before and after, not with the old sentence of now", () => {
    type Rows = { readonly row: number };
    const row =
      (words: string) =>
      (params: Rows): string =>
        `Look at row ${params.row}: ${words}.`;
    const rows = defineScene<Rows, Rows>({
      id: "rows",
      title: "Rows",
      source: null,
      params: { row: { initial: 1, snap: true } },
      steps: [
        { id: "one", duration: 2, caption: row("look it up") },
        { id: "two", duration: 2, to: { row: 2 }, caption: row("found") },
      ],
      model: (params) => params,
      View: () => null,
    });
    const from = "Look at row ".length;
    expect(rows.frame(1.9, {})).toMatchObject({
      caption: "Look at row 1: look it up.",
      change: { from },
    });
    expect(rows.frame(2, {})).toMatchObject({
      caption: "Look at row 2: found.",
      change: { from, comes: 0 },
    });
  });

  test.prop([shapesWith(between(1.2, 10)), between(0, 1)])(
    "never jumps: a letter changes only while nobody sees it",
    (list, share) => {
      const own = sceneOf(list);
      const step = 1 / 60;
      // Most jumps are near the end of a caption, so the test looks there too.
      const near = own.steps.flatMap(({ end }) =>
        [-0.5 * share, -step * share, 0.6 * share].map((seconds) => end + seconds),
      );
      const moments = [share * own.duration, ...near].filter((t) => t < own.duration);
      for (const t of moments) {
        const [now, next] = [lettersAt(own, t), lettersAt(own, Math.min(t + step, own.duration))];
        const other = now.findIndex(({ letter }, i) => letter !== next[i]?.letter);
        const same = other < 0 ? Math.min(now.length, next.length) : other;
        // The steepest place of a soft change of 0.4 seconds.
        const most = (1.5 / 0.4) * step + 1e-9;
        now.forEach(({ strength }, i) => {
          const later = i < same ? (next[i]?.strength ?? 0) : 0;
          expect(Math.abs(strength - later)).toBeLessThanOrEqual(most);
        });
        for (const { strength } of next.slice(same)) {
          expect(strength).toBeLessThanOrEqual(most);
        }
      }
    },
  );

  test.prop([shapesWith(between(0.05, 10))])("shows completely for a third of its time", (list) => {
    const own = sceneOf(list);
    let start = 0;
    for (const { duration } of list.flatMap((step) => step.beats)) {
      for (const share of [0.34, 0.5, 0.66]) {
        const { caption } = own.frame(start + share * duration, {});
        expect(readable(start + share * duration, own)).toBe(caption);
      }
      start += duration;
    }
  });

  it("is there completely where a film stands after a button", () => {
    for (const { start, still } of scene.steps) {
      expect(readable(still)).toBe(scene.frame(start, {}).caption);
    }
  });
});

// ---- Where the buttons go ---------------------------------------------------

describe("the moments of a step", () => {
  type Own = { readonly x: number; readonly guess: number };
  type OwnBeat = Beat<Own, Own>;
  type OwnStep = SceneStep<Own, Own>;
  const sceneWith = (steps: readonly OwnStep[]): Scene =>
    defineScene<Own, Own>({
      id: "test-scene",
      title: "Test scene",
      source: null,
      params: {
        x: { initial: 0, control: CONTROL },
        guess: {
          initial: -1,
          snap: true,
          control: { kind: "answer", label: "How many?", min: 0, max: 3 },
        },
      },
      steps,
      model: (params) => params,
    });
  const go = (duration: number, x: number, caption: string): OwnBeat => ({
    duration,
    to: { x },
    caption,
    ease: linear,
  });
  const rest = (duration: number, caption: string): OwnBeat => ({ duration, caption });
  const stepsOf = (...all: readonly (readonly OwnBeat[])[]): Scene =>
    sceneWith(all.map((beats, i) => ({ id: `${i}`, beats })));
  const startsOf = (steps: readonly OwnStep[]): readonly number[] =>
    sceneWith(steps).steps.map(({ start }) => start);
  const stillsOf = (...all: readonly (readonly OwnBeat[])[]): readonly number[] =>
    stepsOf(...all).steps.map(({ still }) => still);

  // Motions and pauses under a few captions, so that captions often go on over some beats.
  const someBeat: fc.Arbitrary<OwnBeat> = fc
    .record({
      duration: between(0.5, 5),
      x: fc.constantFrom(null, null, 0, 1, 2),
      caption: fc.constantFrom("A.", "B."),
    })
    .map(({ duration, x, caption }) =>
      x === null ? rest(duration, caption) : go(duration, x, caption),
    );
  const someSteps = fc.array(fc.array(someBeat, { minLength: 1, maxLength: 5 }), {
    minLength: 1,
    maxLength: 4,
  });

  test.prop([someSteps])(
    "a film that stands after a button is at the first still picture under the first caption",
    (list) => {
      const scene = stepsOf(...list);
      const EPSILON = 0.01;
      const xAt = (t: number): number => scene.frame(t, {}).params.x ?? Number.NaN;
      const same = (a: number, b: number): boolean => Math.abs(xAt(a) - xAt(b)) < 1e-9;
      list.forEach((beats, i) => {
        const { start, still } = scene.steps[i] ?? { start: 0, still: Number.NaN };
        const [caption] = beats.map((beat) => beat.caption);
        const next = beats.findIndex((beat) => beat.caption !== caption);
        const own = beats.slice(0, next < 0 ? undefined : next);
        const end = own.reduce((t, { duration }) => t + duration, start);
        expect(scene.frame(still, {})).toMatchObject({ stepIndex: i, caption });
        // The caption comes in its first 0.6 seconds and goes in its last 0.4 seconds, or in thirds.
        const [comes, goes] = [0.6, 0.4].map((most) => Math.min(most, (end - start) / 3));
        expect(still).toBeLessThanOrEqual(end - (goes ?? 0) + 1e-9);
        const goesNow = still >= end - (goes ?? 0) - 1e-9;
        // At the end of a short pause, the picture stood until now.
        expect(goesNow || same(still, still + EPSILON) || same(still - EPSILON, still)).toBe(true);
        for (let t = start + (comes ?? 0); t < still - 2 * EPSILON; t += 0.1) {
          const stands = same(t, t + EPSILON) && same(t - EPSILON, t);
          expect(stands, `${t} s, before ${still} s`).toBe(false);
        }
      });
    },
  );

  it("a film stands at the first pause under the first caption of the step", () => {
    const [a, b] = [go(1, 4, "A."), rest(3, "A.")];
    expect(stillsOf([a, b, go(2, 1, "B."), rest(3, "B.")])).toEqual([1]);
    expect(stillsOf([rest(2, "B.")], [a, go(1, 5, "A."), b, go(2, 1, "A."), b])).toEqual([0.6, 4]);
    // This pause is shorter than the time in which the caption comes.
    expect(stillsOf([rest(0.3, "A."), a, b])).toEqual([0.3]);
  });

  it("a film does not stand before the words are there, or after they start to go", () => {
    expect(stillsOf([go(0.2, 4, "A."), rest(3, "A.")])).toEqual([0.6]);
    expect(stillsOf([go(4, 4, "A."), go(4, 1, "B.")])).toEqual([3.6]);
  });

  it("a film stands at the start of a question, also if the picture moves there", () => {
    const question: OwnBeat = { ...go(3, 1, "How many?"), ask: "guess" };
    expect(stillsOf([question])).toEqual([0]);
    expect(stillsOf([go(1, 4, "How many?"), question, rest(2, "How many?")])).toEqual([1]);
    expect(stillsOf([rest(2, "A."), question])).toEqual([0.6]);
  });

  const beats: readonly OwnBeat[] = [
    { duration: 2, caption: "Now it is your turn.", controls: [] },
    { duration: 3, caption: "Move x.", controls: ["x"] },
  ];
  const plain: OwnStep = { id: "a", duration: 4, caption: "A.", controls: [] };

  it("the buttons go to the first moment with a control in the last step", () => {
    expect(startsOf([plain, { id: "try", beats }])).toEqual([0, 6]);
    // A control in an earlier step does not count.
    expect(
      startsOf([
        { ...plain, controls: ["x"] },
        { id: "try", beats },
      ]),
    ).toEqual([0, 6]);
  });

  it("the buttons go to the start of each other step, also if a control comes later", () => {
    expect(startsOf([plain, { id: "b", beats }, { ...plain, id: "c" }])).toEqual([0, 4, 9]);
  });

  it("the buttons go to the start of the first step, so that a scene opens at its start", () => {
    expect(startsOf([{ id: "try", beats }])).toEqual([0]);
  });

  it("the buttons go to the start of the last step if a question comes first, or no control", () => {
    const asks = beats.map((beat) => ({ ...beat, controls: [] }));
    const question = { duration: 3, caption: "How many?", controls: [], ask: "guess" } as const;
    expect(startsOf([plain, { id: "b", beats: [...asks, question, ...beats] }])).toEqual([0, 4]);
    expect(startsOf([plain, { ...plain, id: "b" }])).toEqual([0, 4]);
  });

  it("a control that goes away before the picture stands does not count", () => {
    const leaves: OwnBeat = { ...go(2, 4, "A."), controls: ["x"] };
    const closed: OwnBeat = { ...rest(2, "A."), controls: [] };
    expect(startsOf([plain, { id: "try", beats: [leaves, closed, ...beats] }])).toEqual([0, 10]);
    expect(startsOf([plain, { id: "try", beats: [leaves, ...beats] }])).toEqual([0, 4]);
  });
});

// ---- Captions and formulas --------------------------------------------------

describe("captions and formulas", () => {
  it("gives the caption that a function returns for the model of the moment", () => {
    const scene = defineScene(
      withSteps([
        {
          id: "move",
          beats: [
            { duration: 2, to: { x: 4 }, ease: linear, caption: (m) => `Now x is ${m.x}.` },
            { duration: 2, to: { y: 3 }, caption: (m) => `Then x is ${m.x} and y is ${m.y}.` },
          ],
        },
        { id: "rest", duration: 2, caption: (m) => `At the end y is ${m.y}.` },
      ]),
    );
    expect(scene.frame(0, {}).caption).toBe("Now x is 0.");
    expect(scene.frame(1, {}).caption).toBe("Now x is 2.");
    expect(scene.frame(2, {}).caption).toBe("Then x is 4 and y is 1.");
    expect(scene.frame(4, {}).caption).toBe("At the end y is 3.");
    // The model of the moment has the value of the person.
    expect(scene.frame(1, { x: 7 }).caption).toBe("Now x is 7.");
    expect(scene.frame(2, { x: 7 }).caption).toBe("Then x is 7 and y is 1.");
  });

  it("uses the formula of the beat, else the formula of the step, else no formula", () => {
    const scene = defineScene(
      withSteps([
        {
          id: "with",
          formula: (m) => `step: x = ${m.x}`,
          beats: [
            { duration: 1, caption: "One.", formula: (m) => `beat: y = ${m.y}` },
            { duration: 1, caption: "Two." },
            { duration: 1, caption: "Three.", formula: () => "beat three" },
          ],
        },
        {
          id: "without",
          beats: [
            { duration: 1, caption: "Four.", formula: () => "beat four" },
            { duration: 1, caption: "Five." },
          ],
        },
        { id: "plain-with", duration: 1, caption: "Six.", formula: () => "plain" },
        { id: "plain-without", duration: 1, caption: "Seven." },
      ]),
    );
    const formulas = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5].map((t) => scene.frame(t, {}).formula);
    expect(formulas).toEqual([
      "beat: y = 1",
      "step: x = 0",
      "beat three",
      "beat four",
      null,
      "plain",
      null,
    ]);
    // The formula also gets the model of the moment.
    expect(scene.frame(1.5, { x: 6 }).formula).toBe("step: x = 6");
  });
});

// ---- Controls ---------------------------------------------------------------

describe("controls", () => {
  const steps: readonly SceneStep<Kinds, Kinds>[] = [
    { id: "all", duration: 1, caption: "All." },
    { id: "some", duration: 1, controls: ["on", "speed"], caption: "Some." },
    { id: "none", duration: 1, controls: [], caption: "None." },
    {
      id: "beats",
      controls: ["drag"],
      beats: [
        { duration: 1, caption: "The list of the step." },
        { duration: 1, controls: ["pick", "mark"], caption: "The list of the beat." },
        { duration: 1, controls: [], caption: "An empty list." },
        { duration: 1, ask: "guess", caption: "A question, and the list of the step." },
        { duration: 1, controls: [], ask: "count", caption: "A question, and an empty list." },
        {
          duration: 1,
          controls: ["guess", "speed"],
          ask: "guess",
          caption: "A question, and a list with the asked key.",
        },
      ],
    },
    {
      id: "free",
      beats: [
        { duration: 1, caption: "No list at all." },
        { duration: 1, ask: "count", caption: "A question, and no list at all." },
      ],
    },
  ];
  const scene = defineScene(kinds(steps));
  const offeredAt = (t: number) => scene.frame(t, {}).controls;

  it("lists every control with its key and its initial value, in the order of the parameters", () => {
    expect(scene.controls).toEqual([
      { key: "mark", initial: 0, kind: "direct", min: 0, max: 8, sticky: true },
      { key: "speed", initial: 2, kind: "slider", label: "Speed", min: -5, max: 5, step: 0.5 },
      { key: "on", initial: 0, kind: "toggle", label: "On" },
      { key: "pick", initial: 1, kind: "choice", label: "Pick", options: ["a", "b", "c"] },
      { key: "mode", initial: 0, kind: "choice", label: "Mode", options: ["x", "y"] },
      {
        key: "soft",
        initial: 2,
        kind: "choice",
        label: "Soft",
        options: ["p", "q", "r", "s"],
      },
      { key: "guess", initial: -1, kind: "answer", label: "How many?", min: 0, max: 30 },
      { key: "drag", initial: 0, kind: "direct", min: -2, max: 6 },
      { key: "loose", initial: 1, kind: "direct", min: 1, max: 4, sticky: false },
      { key: "count", initial: 10, kind: "answer", label: "Count?", min: 10, max: 20 },
    ]);
  });

  it("keeps the answers and the sticky direct values, in the order of the parameters", () => {
    expect(scene.kept).toEqual(["mark", "guess", "count"]);
  });

  it("keeps nothing in a scene without answers and sticky controls", () => {
    expect(defineScene(definition(CONTROL)).kept).toEqual([]);
    const toggle = defineScene(definition({ kind: "toggle", label: "x" }));
    expect(toggle.kept).toEqual([]);
    const direct = defineScene(definition({ kind: "direct", min: 0, max: 1 }));
    expect(direct.kept).toEqual([]);
  });

  it("offers all controls in a step without a list", () => {
    expect(offeredAt(0.5)).toEqual([...CONTROL_ORDER]);
    expect(offeredAt(9.5)).toEqual([...CONTROL_ORDER]);
  });

  it("offers the list of a plain step, in the order of the parameters", () => {
    expect(offeredAt(1.5)).toEqual(["speed", "on"]);
    expect(offeredAt(2.5)).toEqual([]);
  });

  it("offers the list of the beat, else the list of the step", () => {
    expect(offeredAt(3.5)).toEqual(["drag"]);
    expect(offeredAt(4.5)).toEqual(["mark", "pick"]);
    expect(offeredAt(5.5)).toEqual([]);
  });

  it("offers the asked key too in a beat with a question", () => {
    expect(offeredAt(6.5)).toEqual(["guess", "drag"]);
    expect(offeredAt(7.5)).toEqual(["count"]);
    expect(offeredAt(8.5)).toEqual(["speed", "guess"]);
    expect(offeredAt(10.5)).toEqual([...CONTROL_ORDER]);
  });

  test.prop([shapes, inside])(
    "the offered keys are the list of the beat, else of the step, else all, and the asked key",
    (list, part) => {
      const scene = sceneOf(list);
      for (const moment of momentsOf(list)) {
        expect(scene.frame(timeIn(moment, part), {}).controls).toEqual(moment.offered);
      }
    },
  );

  it("offers only the control with the exact name", () => {
    // Each name here is a part of another name.
    type Near = { readonly pick: number; readonly pickP: number; readonly pickPF: number };
    const range = { kind: "direct", min: 0, max: 9 } as const;
    const near = defineScene<Near, Near>({
      id: "near-scene",
      title: "Names that are near",
      source: null,
      params: {
        pick: { initial: 1, control: range },
        pickP: { initial: 2, control: range },
        pickPF: { initial: 3, control: range },
      },
      steps: [
        { id: "middle", duration: 1, controls: ["pickP"], caption: "One." },
        { id: "short", duration: 1, controls: ["pick"], caption: "Two." },
        { id: "long", beats: [{ duration: 1, controls: ["pickPF"], caption: "Three." }] },
      ],
      model: (params) => params,
      View: NoPicture,
    });
    const values = { pick: 7, pickP: 8, pickPF: 9 };
    expect(near.frame(0.5, values)).toMatchObject({
      controls: ["pickP"],
      params: { pick: 1, pickP: 8, pickPF: 3 },
    });
    expect(near.frame(1.5, values)).toMatchObject({
      controls: ["pick"],
      params: { pick: 7, pickP: 2, pickPF: 3 },
    });
    expect(near.frame(2.5, values)).toMatchObject({
      controls: ["pickPF"],
      params: { pick: 1, pickP: 2, pickPF: 9 },
    });
  });
});

// ---- Values of the person ---------------------------------------------------

describe("values of the person", () => {
  it("uses a value only at a moment that offers its control", () => {
    const scene = defineScene(
      withSteps([
        {
          id: "s",
          beats: [
            { duration: 2, to: { x: 4 }, ease: linear, caption: "One." },
            { duration: 2, to: { x: 6 }, ease: linear, controls: [], caption: "Two." },
            { duration: 2, caption: "Three." },
          ],
        },
        { id: "closed", duration: 2, to: { x: 1 }, ease: linear, controls: [], caption: "Four." },
      ]),
    );
    const x = (t: number, overrides: Overrides) => scene.frame(t, overrides).params.x;
    // The first beat offers x.
    expect(x(1, { x: 9 })).toBe(9);
    // The second beat does not. The timeline moves x from 4 to 6.
    expect(x(2, { x: 9 })).toBe(4);
    expect(x(3, { x: 9 })).toBe(5);
    // The third beat offers x again.
    expect(x(4, { x: 9 })).toBe(9);
    expect(x(5, { x: 9 })).toBe(9);
    // The plain step does not. At its end x is 1.
    expect(x(8, { x: 9 })).toBe(1);
  });

  it("limits a value to the range of the slider and ignores a value that is not finite", () => {
    const scene = defineScene(
      withSteps([{ id: "s", duration: 2, to: { x: 4 }, ease: linear, caption: "One." }]),
    );
    const x = (value: number) => scene.frame(1, { x: value }).params.x;
    expect(x(10)).toBe(10);
    expect(x(10.5)).toBe(10);
    expect(x(99)).toBe(10);
    expect(x(-0.5)).toBe(0);
    expect(x(3.25)).toBe(3.25);
    // Not finite: the timeline gives the value. It is 2 in the middle of the step.
    expect(x(Number.NaN)).toBe(2);
    expect(x(Infinity)).toBe(2);
    expect(x(-Infinity)).toBe(2);
  });

  it("limits a value to the range of each kind of control", () => {
    const scene = defineScene(kinds([{ id: "all", duration: 1, caption: "All." }]));
    const taken = (overrides: Overrides) => scene.frame(0.5, overrides).params;
    const high = taken({
      mark: 99,
      speed: 99,
      on: 99,
      pick: 99,
      mode: 99,
      soft: 99,
      guess: 99,
      drag: 99,
      loose: 99,
      count: 99,
    });
    expect(high).toEqual({
      ...INITIAL,
      mark: 8,
      speed: 5,
      on: 1,
      pick: 2,
      mode: 1,
      soft: 3,
      guess: 30,
      drag: 6,
      loose: 4,
      count: 20,
    });
    const low = taken({
      mark: -99,
      speed: -99,
      on: -99,
      pick: -99,
      mode: -99,
      soft: -99,
      guess: -99,
      drag: -99,
      loose: -99,
      count: -99,
    });
    expect(low).toEqual({
      ...INITIAL,
      mark: 0,
      speed: -5,
      on: 0,
      pick: 0,
      mode: 0,
      soft: 0,
      guess: 0,
      drag: -2,
      loose: 1,
      count: 10,
    });
    const inRange = taken({ mark: 3, speed: -1.5, on: 1, pick: 2, soft: 1, guess: 12, drag: 5.5 });
    expect(inRange).toEqual({
      ...INITIAL,
      mark: 3,
      speed: -1.5,
      on: 1,
      pick: 2,
      soft: 1,
      guess: 12,
      drag: 5.5,
    });
  });

  it("ignores a value for a parameter without a control, and for a name that is no parameter", () => {
    const scene = defineScene(kinds([{ id: "all", duration: 1, caption: "All." }]));
    expect(scene.frame(0.5, { plain: 1, level: 0, unknown: 5 }).params).toEqual(INITIAL);
    // Every object has these names. They are no parameters, so the frame does not get them.
    const params = scene.frame(0.5, { toString: 1, constructor: 2, valueOf: 3 }).params;
    expect(params).toEqual(INITIAL);
    expect(Object.keys(params).sort()).toEqual([...PARAM_ORDER].sort());
  });

  it("uses the value 0 of the person like any other value", () => {
    // The timeline gives each of these parameters a value that is not 0.
    const scene = defineScene(
      kinds([
        {
          id: "all",
          duration: 1,
          to: { mark: 5, speed: 4, on: 1, pick: 2, mode: 1, soft: 3, guess: 7, drag: 3 },
          caption: "All.",
        },
      ]),
    );
    expect(scene.frame(1, {}).params).toEqual({
      ...INITIAL,
      mark: 5,
      speed: 4,
      on: 1,
      pick: 2,
      mode: 1,
      soft: 3,
      guess: 7,
      drag: 3,
    });
    const zeros = { mark: 0, speed: 0, on: 0, pick: 0, mode: 0, soft: 0, guess: 0, drag: 0 };
    expect(scene.frame(1, zeros).params).toEqual({ ...INITIAL, ...zeros });
  });

  it("gives the values of the timeline again after a frame with a value of the person", () => {
    const scene = defineScene(
      withSteps([
        { id: "a", duration: 2, to: { x: 4 }, ease: linear, caption: "One." },
        { id: "b", duration: 2, to: { x: 6 }, ease: linear, caption: "Two." },
      ]),
    );
    // The exact start of the scene, the border between the steps, and the exact end.
    expect(scene.frame(0, { x: 9 }).params).toEqual({ x: 9, y: 1 });
    expect(scene.frame(0, {}).params).toEqual({ x: 0, y: 1 });
    expect(scene.frame(2, { x: 9 }).params).toEqual({ x: 9, y: 1 });
    expect(scene.frame(2, {}).params).toEqual({ x: 4, y: 1 });
    expect(scene.frame(4, { x: 9 }).params).toEqual({ x: 9, y: 1 });
    expect(scene.frame(4, {}).params).toEqual({ x: 6, y: 1 });
    // The moments between them did not change too.
    expect(scene.frame(1, {}).params).toEqual({ x: 2, y: 1 });
    expect(scene.frame(3, {}).params).toEqual({ x: 5, y: 1 });
    // The same holds for another object with the same values of the person.
    expect(scene.frame(2, { x: 1 }).params).toEqual({ x: 1, y: 1 });
  });

  test.prop([shapes, inside, anyOverrides])(
    "a value counts only where its control is offered, and it stays in the range of the control",
    (list, part, overrides) => {
      const scene = sceneOf(list);
      for (const moment of momentsOf(list)) {
        const { params } = scene.frame(timeIn(moment, part), overrides);
        expect(Object.keys(params).sort()).toEqual([...PARAM_ORDER].sort());
        for (const key of PARAM_ORDER) {
          expectClose(params[key] ?? Number.NaN, expectedValue(key, moment, overrides));
        }
      }
    },
  );

  test.prop([exactShapes, fromStart, anyOverrides])(
    "a frame with values of the person does not change the frame without them",
    (list, part, overrides) => {
      const scene = sceneOf(list);
      const moments = momentsOf(list);
      for (const moment of moments) {
        const t = timeIn(moment, part);
        scene.frame(t, overrides);
        const { params } = scene.frame(t, {});
        for (const key of PARAM_ORDER) {
          expect(params[key]).toBe(moment.directed[key]);
        }
      }
      // The exact end of the scene belongs to the last beat.
      const last = moments.at(-1);
      if (last === undefined) {
        throw new Error("A random scene has at least one beat.");
      }
      scene.frame(last.end, overrides);
      const { params } = scene.frame(last.end, {});
      for (const key of PARAM_ORDER) {
        expect(params[key]).toBe(last.directed[key]);
      }
    },
  );
});

// ---- Questions --------------------------------------------------------------

describe("questions", () => {
  it("gives the asked key and the end of the beat during a beat with a question", () => {
    const scene = defineScene(
      kinds([
        { id: "before", duration: 2, caption: "Before." },
        {
          id: "quiz",
          beats: [
            { duration: 3, caption: "The question comes." },
            { duration: 10, ask: "guess", caption: "How many?" },
            { duration: 4, caption: "The answer." },
            { duration: 6, ask: "count", caption: "Count them." },
          ],
        },
        { id: "after", duration: 2, caption: "After." },
      ]),
    );
    const question = (t: number) => scene.frame(t, {}).question;
    expect(question(0)).toBeNull();
    expect(question(1)).toBeNull();
    expect(question(2)).toBeNull();
    expect(question(4.5)).toBeNull();
    expect(question(5)).toEqual({ key: "guess", resumeAt: 15 });
    expect(question(10)).toEqual({ key: "guess", resumeAt: 15 });
    expect(question(14.5)).toEqual({ key: "guess", resumeAt: 15 });
    expect(question(15)).toBeNull();
    expect(question(18.5)).toBeNull();
    expect(question(19)).toEqual({ key: "count", resumeAt: 25 });
    expect(question(24.5)).toEqual({ key: "count", resumeAt: 25 });
    expect(question(25)).toBeNull();
    expect(question(27)).toBeNull();
    // A value of the person does not change the question.
    expect(scene.frame(10, { guess: 6 }).question).toEqual({ key: "guess", resumeAt: 15 });
  });

  test.prop([shapes, inside])(
    "the question is null, or it names the asked key and the end time of its beat",
    (list, part) => {
      const scene = sceneOf(list);
      for (const moment of momentsOf(list)) {
        const { question } = scene.frame(timeIn(moment, part), {});
        if (moment.ask === null) {
          expect(question).toBeNull();
          continue;
        }
        expect(Object.keys(question ?? {}).sort()).toEqual(["key", "resumeAt"]);
        expect(question?.key).toBe(moment.ask);
        expectClose(question?.resumeAt ?? Number.NaN, moment.end);
      }
    },
  );
});

// ---- Snap -------------------------------------------------------------------

describe("snap", () => {
  it("gives a snap parameter its new value for the whole beat", () => {
    type Jump = { readonly x: number; readonly n: number };
    const scene = defineScene<Jump, Jump>({
      id: "jump-scene",
      title: "Jump",
      source: null,
      params: { x: { initial: 0 }, n: { initial: 1, snap: true } },
      steps: [
        {
          id: "s",
          beats: [
            { duration: 2, to: { x: 4, n: 5 }, ease: linear, caption: "One." },
            { duration: 2, to: { x: 8 }, ease: linear, caption: "Two." },
            { duration: 2, to: { n: 2 }, caption: "Three." },
          ],
        },
        { id: "plain", duration: 2, to: { n: 7, x: 0 }, ease: linear, caption: "Four." },
      ],
      model: (params) => params,
      View: NoPicture,
    });
    const at = (t: number) => scene.frame(t, {}).params;
    // The first beat names n. So n is 5 from the exact start, and x moves smoothly.
    expect(at(0)).toEqual({ x: 0, n: 5 });
    expect(at(1)).toEqual({ x: 2, n: 5 });
    expect(at(1.75)).toMatchObject({ n: 5 });
    // The second beat does not name n. So n keeps its value from before.
    expect(at(2)).toEqual({ x: 4, n: 5 });
    expect(at(3)).toEqual({ x: 6, n: 5 });
    // The third beat names n again.
    expect(at(4)).toEqual({ x: 8, n: 2 });
    expect(at(5)).toEqual({ x: 8, n: 2 });
    // The same holds for a plain step.
    expect(at(6)).toEqual({ x: 8, n: 7 });
    expect(at(7)).toEqual({ x: 4, n: 7 });
    expect(at(8)).toEqual({ x: 0, n: 7 });
  });

  it("moves a parameter smoothly when snap is false or not given", () => {
    type Mixed = { readonly a: number; readonly b: number; readonly n: number };
    const scene = defineScene<Mixed, Mixed>({
      id: "mixed-scene",
      title: "Mixed",
      source: null,
      params: { a: { initial: 0, snap: false }, b: { initial: 0 }, n: { initial: 0, snap: true } },
      steps: [
        {
          id: "s",
          beats: [{ duration: 2, to: { a: 4, b: 8, n: 6 }, ease: linear, caption: "One." }],
        },
        { id: "p", duration: 2, to: { a: 0, b: 0, n: 2 }, ease: linear, caption: "Two." },
      ],
      model: (params) => params,
      View: NoPicture,
    });
    const at = (t: number) => scene.frame(t, {}).params;
    expect(at(0)).toEqual({ a: 0, b: 0, n: 6 });
    expect(at(1)).toEqual({ a: 2, b: 4, n: 6 });
    expect(at(2)).toEqual({ a: 4, b: 8, n: 2 });
    expect(at(3)).toEqual({ a: 2, b: 4, n: 2 });
    expect(at(4)).toEqual({ a: 0, b: 0, n: 2 });
  });

  it("gives a snap parameter only whole numbers, also from a link", () => {
    type Both = { readonly place: number; readonly angle: number };
    const slider = { kind: "slider", label: "Angle", min: 0, max: 4, step: 1 } as const;
    const scene = defineScene<Both, Both>({
      id: "link-scene",
      title: "Link",
      source: null,
      params: {
        place: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 3 } },
        angle: { initial: 0, control: slider },
      },
      steps: [{ id: "s", duration: 2, caption: "One." }],
      model: (params) => params,
      View: NoPicture,
    });
    const { params } = scene.frame(1, { place: 1.7, angle: 1.7 });
    expect(params).toEqual({ place: 2, angle: 1.7 });
  });

  test.prop([exactShapes, fromStart])(
    "a snap parameter has the value of its beat from the exact start, or its value from before",
    (list, part) => {
      const scene = sceneOf(list);
      for (const moment of momentsOf(list)) {
        const { params } = scene.frame(timeIn(moment, part), {});
        for (const key of PARAM_ORDER) {
          expect(params[key]).toBe(moment.directed[key]);
        }
      }
    },
  );
});

// ---- Stage, view and overlay ------------------------------------------------

type Picture = { readonly twice: number; readonly y: number };

const PictureView = (_props: { readonly model: Picture }) => null;
const PictureOverlay = (_props: { readonly model: Picture }) => null;

function picture(
  extra: Partial<SceneDefinition<Params, Picture>>,
): SceneDefinition<Params, Picture> {
  return {
    id: "picture-scene",
    title: "Picture",
    source: null,
    params: { x: { initial: 0, control: CONTROL }, y: { initial: 1 } },
    steps: [
      { id: "first", duration: 2, to: { x: 4 }, caption: "First." },
      { id: "second", duration: 2, to: { y: 3 }, caption: "Second." },
    ],
    model: (params) => ({ twice: 2 * params.x, y: params.y }),
    View: PictureView,
    ...extra,
  };
}

describe("stage", () => {
  it("gives the axes and the free camera when the definition has no stage", () => {
    expect(defineScene(picture({})).stage).toEqual({ frame: "axes", camera: "free" });
  });

  it("gives the stage of the definition", () => {
    const own = defineScene(picture({ stage: { frame: "none", camera: "flat" } }));
    expect(own.stage).toEqual({ frame: "none", camera: "flat" });
    const mixed = defineScene(picture({ stage: { frame: "axes", camera: "flat" } }));
    expect(mixed.stage).toEqual({ frame: "axes", camera: "flat" });
  });
});

describe("view and overlay", () => {
  it("needs no canvas without a view", () => {
    const { View: _, ...page } = picture({ Overlay: PictureOverlay });
    const scene = defineScene(page);
    expect(scene.canvas).toBe(false);
    expect(scene.frame(2, {}).view).toBeNull();
    expect(scene.frame(2, {}).overlay?.props).toEqual({ model: { twice: 8, y: 1 } });
    expect(defineScene(picture({})).canvas).toBe(true);
  });

  it("gives an element of the view with the model of the moment", () => {
    const scene = defineScene(picture({}));
    const start = scene.frame(0, {}).view;
    expect(isValidElement(start)).toBe(true);
    expect(start?.type).toBe(PictureView);
    expect(start?.props).toEqual({ model: { twice: 0, y: 1 } });
    expect(scene.frame(2, {}).view?.props).toEqual({ model: { twice: 8, y: 1 } });
    expect(scene.frame(4, {}).view?.props).toEqual({ model: { twice: 8, y: 3 } });
    expect(scene.frame(2, { x: 3 }).view?.props).toEqual({ model: { twice: 6, y: 1 } });
  });

  it("gives no overlay when the definition has none", () => {
    const scene = defineScene(picture({}));
    expect(scene.frame(0, {}).overlay).toBeNull();
    expect(scene.frame(3, { x: 3 }).overlay).toBeNull();
  });

  it("gives an element of the overlay with the model of the moment", () => {
    const scene = defineScene(picture({ Overlay: PictureOverlay }));
    const frame = scene.frame(2, { x: 3 });
    expect(isValidElement(frame.overlay)).toBe(true);
    expect(frame.overlay?.type).toBe(PictureOverlay);
    expect(frame.overlay?.props).toEqual({ model: { twice: 6, y: 1 } });
    // The view is still the view.
    expect(frame.view?.type).toBe(PictureView);
    expect(frame.view?.props).toEqual({ model: { twice: 6, y: 1 } });
    expect(scene.frame(4, {}).overlay?.props).toEqual({ model: { twice: 8, y: 3 } });
  });
});

describe("words from the model", () => {
  // In this scene the model is not the same as the parameters. So a function
  // that gets the parameters gives other words.
  const scene = defineScene(
    picture({
      steps: [
        {
          id: "plain",
          duration: 2,
          to: { x: 4 },
          ease: linear,
          caption: (m) => `Twice x is ${m.twice}.`,
          formula: (m) => `2x = ${m.twice}`,
        },
        {
          id: "beats",
          formula: (m) => `step: 2x = ${m.twice}`,
          beats: [
            { duration: 2, to: { x: 1 }, ease: linear, caption: (m) => `Now it is ${m.twice}.` },
            {
              duration: 2,
              caption: (m) => `It stays ${m.twice}.`,
              formula: (m) => `beat: 2x = ${m.twice}`,
            },
          ],
        },
      ],
    }),
  );
  const words = (t: number, overrides: Overrides = {}) => {
    const { caption, formula } = scene.frame(t, overrides);
    return { caption, formula };
  };

  it("gives the model to the caption and the formula of a plain step", () => {
    expect(words(0)).toEqual({ caption: "Twice x is 0.", formula: "2x = 0" });
    expect(words(1)).toEqual({ caption: "Twice x is 4.", formula: "2x = 4" });
    expect(words(1, { x: 3 })).toEqual({ caption: "Twice x is 6.", formula: "2x = 6" });
  });

  it("gives the model to the caption and the formula of a beat and of its step", () => {
    expect(words(2)).toEqual({ caption: "Now it is 8.", formula: "step: 2x = 8" });
    expect(words(5)).toEqual({ caption: "It stays 2.", formula: "beat: 2x = 2" });
    expect(words(2, { x: 3 })).toEqual({ caption: "Now it is 6.", formula: "step: 2x = 6" });
    expect(words(5, { x: 3 })).toEqual({ caption: "It stays 6.", formula: "beat: 2x = 6" });
  });
});

describe("the scene", () => {
  it("has the id, the title and the source of the definition", () => {
    const plain = defineScene(definition(CONTROL));
    expect(plain.id).toBe("test-scene");
    expect(plain.title).toBe("Test scene");
    expect(plain.sources).toEqual([]);

    const source = { book: "database-system-concepts", chapter: "3", pages: [10, 12] } as const;
    const fromBook = defineScene({ ...definition(CONTROL), id: "book-scene", source });
    expect(fromBook.id).toBe("book-scene");
    expect(fromBook.title).toBe("Test scene");
    expect(fromBook.sources).toEqual([source]);
  });

  it("can come from more than one book", () => {
    const source = [
      { book: "database-system-concepts", chapter: "3", pages: [10, 12] },
      { book: "three-easy-pieces", chapter: "5" },
    ] as const;
    expect(defineScene({ ...definition(CONTROL), source }).sources).toEqual(source);
  });
});

describe("a step with every field", () => {
  const scene = defineScene(
    kinds([
      {
        id: "full-plain",
        title: "Plain",
        duration: 2,
        to: { speed: 4, mark: 3 },
        ease: linear,
        caption: (m) => `The speed is ${m.speed}.`,
        formula: (m) => `v = ${m.speed}`,
        controls: ["on"],
      },
      {
        id: "full-beats",
        title: "Beats",
        formula: (m) => `step: v = ${m.speed}`,
        controls: ["speed"],
        beats: [
          {
            duration: 2,
            to: { speed: 0, mark: 6 },
            ease: linear,
            caption: (m) => `The mark is ${m.mark}.`,
            formula: (m) => `beat: v = ${m.speed}`,
            controls: ["drag"],
            ask: "guess",
          },
          { duration: 2, caption: "The rest." },
        ],
      },
    ]),
  );
  /** The frame without the picture. */
  const at = (t: number, overrides: Overrides = {}) => {
    const { stepIndex, params, caption, formula, controls, question } = scene.frame(t, overrides);
    return { stepIndex, params, caption, formula, controls, question };
  };

  it("lists the two steps", () => {
    expect(scene.steps).toEqual([
      { id: "full-plain", start: 0, still: 1.6, end: 2, title: "Plain" },
      { id: "full-beats", start: 2, still: 2, end: 6, title: "Beats" },
    ]);
    expect(scene.duration).toBe(6);
  });

  it("gives every part of the frame in a plain step", () => {
    // Half of the step. The speed moves from 2 to 4. The mark is a snap parameter.
    expect(at(1)).toEqual({
      stepIndex: 0,
      params: { ...INITIAL, speed: 3, mark: 3 },
      caption: "The speed is 3.",
      formula: "v = 3",
      controls: ["on"],
      question: null,
    });
    // The step offers only the toggle.
    expect(at(1, { on: 1, speed: -4, mark: 7 })).toEqual({
      stepIndex: 0,
      params: { ...INITIAL, speed: 3, mark: 3, on: 1 },
      caption: "The speed is 3.",
      formula: "v = 3",
      controls: ["on"],
      question: null,
    });
  });

  it("gives every part of the frame in a beat with a question", () => {
    // Half of the beat. The speed moves from 4 to 0.
    expect(at(3)).toEqual({
      stepIndex: 1,
      params: { ...INITIAL, speed: 2, mark: 6 },
      caption: "The mark is 6.",
      formula: "beat: v = 2",
      controls: ["guess", "drag"],
      question: { key: "guess", resumeAt: 4 },
    });
    // The beat offers the drag and the asked key, not the list of its step.
    expect(at(3, { speed: -4, drag: 5, guess: 12, on: 1 })).toEqual({
      stepIndex: 1,
      params: { ...INITIAL, speed: 2, mark: 6, drag: 5, guess: 12 },
      caption: "The mark is 6.",
      formula: "beat: v = 2",
      controls: ["guess", "drag"],
      question: { key: "guess", resumeAt: 4 },
    });
  });

  it("gives the formula and the list of the step in a beat without its own", () => {
    expect(at(5)).toEqual({
      stepIndex: 1,
      params: { ...INITIAL, speed: 0, mark: 6 },
      caption: "The rest.",
      formula: "step: v = 0",
      controls: ["speed"],
      question: null,
    });
    // The answer from before does not count here: this beat does not offer its control.
    expect(at(5, { speed: -4, drag: 5, guess: 12 })).toEqual({
      stepIndex: 1,
      params: { ...INITIAL, speed: -4, mark: 6 },
      caption: "The rest.",
      formula: "step: v = -4",
      controls: ["speed"],
      question: null,
    });
  });
});

// ---- Definitions that defineScene refuses -----------------------------------

const REFUSED = "refused-scene";

/** defineScene must throw an Error, and the message must name the scene and have the given parts. */
function expectRefused(make: () => unknown, ...parts: readonly string[]): void {
  expect(make).toThrow(Error);
  expect(make).toThrow(REFUSED);
  for (const part of parts) {
    expect(make).toThrow(part);
  }
}

/** A definition with the id of the refused scene and one control for x. */
function refusedWith(control: Control): () => Scene {
  return () => defineScene({ ...definition(control), id: REFUSED });
}

describe("refused definitions", () => {
  it("accepts the valid scenes that the cases below change", () => {
    expect(refusedWith(CONTROL)).not.toThrow();
    expect(refusedWith({ kind: "toggle", label: "x" })).not.toThrow();
    expect(refusedWith({ kind: "choice", label: "x", options: ["a", "b"] })).not.toThrow();
    expect(refusedWith({ kind: "answer", label: "x", min: 0, max: 1 })).not.toThrow();
    expect(refusedWith({ kind: "direct", min: -1, max: 0 })).not.toThrow();
    expect(() =>
      defineScene(kinds([{ id: "s", beats: [{ duration: 1, caption: "One." }] }], REFUSED)),
    ).not.toThrow();
  });

  it("refuses a slider without min < max and step > 0", () => {
    expectRefused(refusedWith({ ...CONTROL, min: 5, max: 1 }), "min < max");
    expectRefused(refusedWith({ ...CONTROL, min: 3, max: 3 }), "min < max");
    expectRefused(refusedWith({ ...CONTROL, min: Number.NaN }), "min < max");
    expectRefused(refusedWith({ ...CONTROL, step: 0 }), "min < max");
    expectRefused(refusedWith({ ...CONTROL, step: -0.1 }), "min < max");
    expectRefused(refusedWith({ ...CONTROL, step: Number.NaN }), "min < max");
  });

  it("refuses a choice with fewer than two options", () => {
    expectRefused(refusedWith({ kind: "choice", label: "x", options: [] }));
    expectRefused(refusedWith({ kind: "choice", label: "x", options: ["only"] }));
  });

  it("accepts one option for each answer, and refuses another count", () => {
    const answer = { kind: "answer", label: "x", min: 1, max: 3 } as const;
    expect(refusedWith({ ...answer, options: ["a", "b", "c"] })).not.toThrow();
    expectRefused(refusedWith({ ...answer, options: ["a", "b"] }), "one option for each answer");
    expectRefused(refusedWith({ ...answer, options: [] }), "one option for each answer");
  });

  it("refuses an answer control without min < max", () => {
    expectRefused(refusedWith({ kind: "answer", label: "x", min: 30, max: 0 }));
    expectRefused(refusedWith({ kind: "answer", label: "x", min: 4, max: 4 }));
    // NaN is not less than a number, and no number is less than NaN.
    expectRefused(refusedWith({ kind: "answer", label: "x", min: Number.NaN, max: 4 }));
    expectRefused(refusedWith({ kind: "answer", label: "x", min: 0, max: Number.NaN }));
  });

  it("refuses a direct control without min < max", () => {
    expectRefused(refusedWith({ kind: "direct", min: 6, max: -2 }));
    expectRefused(refusedWith({ kind: "direct", min: 0, max: 0 }));
    expectRefused(refusedWith({ kind: "direct", min: 0, max: 0, sticky: true }));
    expectRefused(refusedWith({ kind: "direct", min: Number.NaN, max: 4 }));
    expectRefused(refusedWith({ kind: "direct", min: 0, max: Number.NaN }));
  });

  it("refuses a plain step that offers a key without a control", () => {
    expectRefused(() =>
      defineScene(
        withSteps([{ id: "s", duration: 1, controls: ["x", "y"], caption: "One." }], REFUSED),
      ),
    );
    expectRefused(() =>
      defineScene(kinds([{ id: "s", duration: 1, controls: ["level"], caption: "One." }], REFUSED)),
    );
  });

  it("refuses a step with beats that offers a key without a control", () => {
    expectRefused(() =>
      defineScene(
        kinds(
          [
            {
              id: "s",
              controls: ["speed", "plain"],
              beats: [
                { duration: 1, controls: ["speed"], caption: "One." },
                { duration: 1, caption: "Two." },
              ],
            },
          ],
          REFUSED,
        ),
      ),
    );
  });

  it("refuses a step list with a key without a control, also when each beat has its own list", () => {
    expectRefused(() =>
      defineScene(
        kinds(
          [
            {
              id: "s",
              controls: ["plain"],
              beats: [
                { duration: 1, controls: ["speed"], caption: "One." },
                { duration: 1, controls: [], caption: "Two." },
              ],
            },
          ],
          REFUSED,
        ),
      ),
    );
  });

  it("refuses a beat that offers a key without a control", () => {
    expectRefused(() =>
      defineScene(
        kinds(
          [
            {
              id: "s",
              controls: ["speed"],
              beats: [
                { duration: 1, caption: "One." },
                { duration: 1, controls: ["on", "level"], caption: "Two." },
              ],
            },
          ],
          REFUSED,
        ),
      ),
    );
  });

  it("refuses a list with a name that is no parameter", () => {
    // Such a name passes the type check only with a cast.
    const noParameter = "missing" as KindKey;
    expectRefused(() =>
      defineScene(
        kinds([{ id: "s", duration: 1, controls: [noParameter], caption: "One." }], REFUSED),
      ),
    );
    expectRefused(() =>
      defineScene(
        kinds(
          [{ id: "s", beats: [{ duration: 1, controls: [noParameter], caption: "One." }] }],
          REFUSED,
        ),
      ),
    );
  });

  it("refuses a list with a name that every object has", () => {
    // "toString" and "constructor" are no parameters. A lookup in a plain object finds them.
    for (const name of ["toString", "constructor", "hasOwnProperty"]) {
      const inherited = name as KindKey;
      expectRefused(() =>
        defineScene(
          kinds([{ id: "s", duration: 1, controls: [inherited], caption: "One." }], REFUSED),
        ),
      );
      expectRefused(() =>
        defineScene(
          kinds(
            [{ id: "s", beats: [{ duration: 1, controls: [inherited], caption: "One." }] }],
            REFUSED,
          ),
        ),
      );
      expectRefused(() =>
        defineScene(
          kinds([{ id: "s", beats: [{ duration: 1, ask: inherited, caption: "One." }] }], REFUSED),
        ),
      );
    }
  });

  it("refuses a question for a key that is not an answer control", () => {
    const asking = (ask: KindKey) => () =>
      defineScene(kinds([{ id: "s", beats: [{ duration: 1, ask, caption: "One." }] }], REFUSED));
    expect(asking("guess")).not.toThrow();
    expect(asking("count")).not.toThrow();
    // Other kinds of controls.
    expectRefused(asking("speed"));
    expectRefused(asking("on"));
    expectRefused(asking("pick"));
    expectRefused(asking("mode"));
    expectRefused(asking("drag"));
    expectRefused(asking("mark"));
    // No control at all.
    expectRefused(asking("plain"));
    expectRefused(asking("level"));
    expectRefused(asking("missing" as KindKey));
  });

  it("refuses a question for another kind of control, also when the beat lists that control", () => {
    expectRefused(() =>
      defineScene(
        kinds(
          [
            {
              id: "s",
              beats: [{ duration: 1, controls: ["speed"], ask: "speed", caption: "One." }],
            },
          ],
          REFUSED,
        ),
      ),
    );
  });

  // A link and the saved place name a step by its id. So an id names one step only.
  it("refuses two steps with the same id", () => {
    const plain = { duration: 1, caption: "One." };
    const withBeats = { beats: [{ duration: 1, caption: "One." }] };
    expectRefused(
      () =>
        defineScene(
          kinds(
            [
              { id: "a", ...plain },
              { id: "a", ...plain },
            ],
            REFUSED,
          ),
        ),
      '"a"',
    );
    expectRefused(
      () =>
        defineScene(
          kinds(
            [
              { id: "a", ...plain },
              { id: "a", ...withBeats },
            ],
            REFUSED,
          ),
        ),
      '"a"',
    );
    expectRefused(
      () =>
        defineScene(
          kinds(
            [
              { id: "a", ...withBeats },
              { id: "a", ...withBeats },
            ],
            REFUSED,
          ),
        ),
      '"a"',
    );
  });

  // The timeline names the beat n of the step "a" as "a:n". A step id with ":" can be the same name.
  it("refuses a step id with the sign that is kept for beats", () => {
    const beats = { beats: [{ duration: 1, caption: "One." }] };
    expectRefused(
      () =>
        defineScene(
          kinds(
            [
              { id: "a:1", duration: 1, caption: "One." },
              { id: "a", ...beats },
            ],
            REFUSED,
          ),
        ),
      '"a:1"',
    );
    expectRefused(() => defineScene(kinds([{ id: "b:2", ...beats }], REFUSED)), '"b:2"');
  });

  it("accepts steps with different ids, with and without beats", () => {
    const beats = { beats: [{ duration: 1, caption: "One." }] };
    const scene = defineScene(
      kinds(
        [
          { id: "a", duration: 1, caption: "One." },
          { id: "a-1", ...beats },
        ],
        REFUSED,
      ),
    );
    expect(scene.steps.map((step) => step.id)).toEqual(["a", "a-1"]);
  });

  it("names the scene when a step has a duration that is not above 0", () => {
    expectRefused(() => defineScene(kinds([{ id: "a", duration: 0, caption: "One." }], REFUSED)));
    expectRefused(() =>
      defineScene(kinds([{ id: "a", beats: [{ duration: -1, caption: "One." }] }], REFUSED)),
    );
  });

  it("refuses a step with an empty list of beats", () => {
    expectRefused(() => defineScene(kinds([{ id: "s", beats: [] }], REFUSED)));
    expectRefused(() =>
      defineScene(
        kinds(
          [
            { id: "first", duration: 1, caption: "One." },
            { id: "empty", title: "Empty", controls: ["speed"], beats: [] },
          ],
          REFUSED,
        ),
      ),
    );
  });
});
