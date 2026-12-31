import { createElement } from "react";
import { smooth } from "../math/motion";
import { type Overrides, type Range, takeOver } from "../timeline/takeover";
import { compile, locate, type Step, sumOf, type Values, valuesAt } from "../timeline/timeline";
import { sourcesOf } from "./source";
import type {
  Control,
  Frame,
  ParamSpec,
  Scene,
  SceneControl,
  SceneDefinition,
  StageOptions,
  Words,
} from "./types";

/** For the files of a scene: its listing, its beats if a function makes them, and its tests. */
export type { Beat, Frame, SceneListing } from "./types";

const DEFAULT_STAGE: StageOptions = { frame: "axes", camera: "free" };

/**
 * Seconds. A caption goes softly at the end of its time. Then the next one comes
 * softly. Two sentences are never on each other, because nobody can read them.
 */
const CAPTION_GOES = 0.4;
const CAPTION_COMES = 0.6;
/** A short caption uses at most this part of its time to come, and the same part to go. */
const CAPTION_SOFT_PART = 1 / 3;

/** A start of fewer words does not stay for the next caption. One word alone looks like a fault. */
const WORDS_THAT_STAY = 2;

/** The count of the letters at the start of a caption that stay, because the caption beside it starts with the same words. */
function lettersThatStay(caption: string, beside: string): number {
  if (caption === beside) {
    return caption.length;
  }
  const [words, others] = [caption, beside].map((text) => text.split(/\b/)) as [string[], string[]];
  const different = words.findIndex((word, i) => word !== others[i]);
  const same = words.slice(0, different < 0 ? words.length : different);
  const count = same.filter((word) => /\w/.test(word)).length;
  return count < WORDS_THAT_STAY ? 0 : same.join("").length;
}

/** What the page shows during one part of the timeline: a plain step, or one beat of a step. */
interface Part<M> {
  readonly stepIndex: number;
  readonly caption: Words<M>;
  readonly formula: ((model: M) => string) | undefined;
  /** The keys of the controls that the person can use, in the order of the scene's parameters. */
  readonly controls: readonly string[];
  readonly ranges: Readonly<Record<string, Range>>;
  readonly ask: string | undefined;
}

/** The values that a control can give. Throws an error for a control that allows no choice. */
function rangeOf(sceneId: string, key: string, control: Control): Range {
  switch (control.kind) {
    case "slider":
      if (!(control.min < control.max) || !(control.step > 0)) {
        throw new Error(
          `Scene "${sceneId}": the control of "${key}" needs min < max and step > 0.`,
        );
      }
      return { min: control.min, max: control.max };
    case "toggle":
      return { min: 0, max: 1 };
    case "choice":
      if (control.options.length < 2) {
        throw new Error(`Scene "${sceneId}": the control of "${key}" needs two options or more.`);
      }
      return { min: 0, max: control.options.length - 1 };
    case "answer":
    case "direct":
      if (!(control.min < control.max)) {
        throw new Error(`Scene "${sceneId}": the control of "${key}" needs min < max.`);
      }
      if (
        control.kind === "answer" &&
        control.options !== undefined &&
        control.options.length !== control.max - control.min + 1
      ) {
        throw new Error(
          `Scene "${sceneId}": the control of "${key}" needs one option for each answer from min to max.`,
        );
      }
      return { min: control.min, max: control.max };
  }
}

/** Between the id of a step and the number of a beat, in the ids of the timeline. */
const BEAT_MARK = ":";

/** Compiles the timeline. An error names the scene, so the author finds the place. */
function compiled<P extends Values>(
  sceneId: string,
  initial: P,
  steps: readonly Step<P>[],
  snap: readonly (keyof P & string)[],
) {
  try {
    return compile(initial, steps, { snap });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Scene "${sceneId}": ${reason}`);
  }
}

/**
 * Turns a definition into a scene that the player can show. Throws an error
 * if the steps cannot make a timeline, or if a control is not valid.
 */
export function defineScene<P extends Values, M>(definition: SceneDefinition<P, M>): Scene {
  const specs = Object.entries<ParamSpec>(definition.params);

  const initial = Object.fromEntries(specs.map(([key, spec]) => [key, spec.initial])) as P;
  const snap = specs.filter(([, spec]) => spec.snap === true).map(([key]) => key);

  const controls: SceneControl[] = [];
  const ranges: Record<string, Range> = {};
  for (const [key, spec] of specs) {
    if (spec.control !== undefined) {
      const range = rangeOf(definition.id, key, spec.control);
      ranges[key] = spec.snap === true ? { ...range, whole: true } : range;
      controls.push({ key, initial: spec.initial, ...spec.control });
    }
  }
  const order = controls.map((control) => control.key);
  const answers = new Set(
    controls.filter((control) => control.kind === "answer").map((control) => control.key),
  );

  /** Checks a list of control names and puts it in the order of the parameters. */
  const offered = (stepId: string, names: readonly string[] | undefined, ask?: string) => {
    if (ask !== undefined && !answers.has(ask)) {
      throw new Error(
        `Scene "${definition.id}": step "${stepId}" asks for "${ask}", which is not an answer control.`,
      );
    }
    const wanted = new Set(names ?? order);
    if (ask !== undefined) {
      wanted.add(ask);
    }
    for (const name of wanted) {
      if (!Object.hasOwn(ranges, name)) {
        throw new Error(
          `Scene "${definition.id}": step "${stepId}" offers "${name}", which has no control.`,
        );
      }
    }
    const keys = order.filter((key) => wanted.has(key));
    return {
      controls: keys,
      ranges: Object.fromEntries(keys.map((key) => [key, ranges[key] as Range])),
    };
  };

  // A link and the saved progress name a step by its id, so an id is used one time only.
  const stepIds = new Set<string>();
  for (const step of definition.steps) {
    if (step.id.includes(BEAT_MARK)) {
      throw new Error(
        `Scene "${definition.id}": the step id "${step.id}" has the sign "${BEAT_MARK}", which is kept for beats.`,
      );
    }
    if (stepIds.has(step.id)) {
      throw new Error(`Scene "${definition.id}": the step id "${step.id}" is used more than once.`);
    }
    stepIds.add(step.id);
  }

  // A step with beats becomes one timeline step for each beat.
  const timelineSteps: Step<P>[] = [];
  const parts: Part<M>[] = [];
  const firstPart: number[] = [];
  definition.steps.forEach((step, stepIndex) => {
    firstPart.push(parts.length);
    if (!("beats" in step)) {
      timelineSteps.push(step);
      parts.push({
        stepIndex,
        caption: step.caption,
        formula: step.formula,
        ask: undefined,
        ...offered(step.id, step.controls),
      });
      return;
    }
    if (step.beats.length === 0) {
      throw new Error(`Scene "${definition.id}": step "${step.id}" needs at least one beat.`);
    }
    // The list of the step is checked also when each beat has its own list.
    offered(step.id, step.controls);
    step.beats.forEach((beat, beatIndex) => {
      timelineSteps.push({
        id: `${step.id}${BEAT_MARK}${beatIndex + 1}`,
        duration: beat.duration,
        ...(beat.to === undefined ? {} : { to: beat.to }),
        ...(beat.ease === undefined ? {} : { ease: beat.ease }),
      });
      parts.push({
        stepIndex,
        caption: beat.caption,
        formula: beat.formula ?? step.formula,
        ask: beat.ask,
        ...offered(step.id, beat.controls ?? step.controls, beat.ask),
      });
    });
  });

  const timeline = compiled(definition.id, initial, timelineSteps, snap);
  const stage = definition.stage ?? DEFAULT_STAGE;
  const wordsOf = (words: Words<M>, model: () => M): string =>
    typeof words === "function" ? words(model()) : words;

  /** The words of a part at its start or at its end. There are none before the first part and after the last one. */
  const wordsAt = (index: number, side: "entry" | "to", overrides: Overrides): string => {
    const [part, segment] = [parts[index], timeline.segments[index]];
    return part === undefined || segment === undefined
      ? ""
      : wordsOf(part.caption, () =>
          definition.model(takeOver(segment[side], part.ranges, overrides)),
        );
  };

  // For each part, the first and the last of the parts beside it that have the same caption.
  const isNew = parts.map(({ caption }, index) => parts[index - 1]?.caption !== caption);
  const stands = parts.map((_, index) => {
    const next = isNew.indexOf(true, index + 1);
    return { first: isNew.lastIndexOf(true, index), last: (next < 0 ? parts.length : next) - 1 };
  });

  /** How the caption of a part comes and goes. The first caption is there from the start, and the last one stays. */
  const changeAt = (
    index: number,
    t: number,
    caption: string,
    overrides: Overrides,
  ): Frame["change"] => {
    const { first, last } = stands[index] ?? { first: 0, last: 0 };
    const start = timeline.segments[first]?.start ?? 0;
    const end = timeline.segments[last]?.end ?? timeline.duration;
    const longest = (end - start) * CAPTION_SOFT_PART;
    const comes = first === 0 ? 1 : smooth((t - start) / Math.min(CAPTION_COMES, longest));
    const goes =
      last === parts.length - 1 ? 1 : smooth((end - t) / Math.min(CAPTION_GOES, longest));
    if (comes === 1 && goes === 1) {
      return { from: 0, comes, goes };
    }
    const beside =
      comes < 1 ? wordsAt(first - 1, "to", overrides) : wordsAt(last + 1, "entry", overrides);
    return { from: lettersThatStay(caption, beside), comes, goes };
  };

  /** The last part of the same step with the same caption. */
  const lastWith = (index: number): number => {
    const next = firstPart[(parts[index]?.stepIndex ?? 0) + 1] ?? parts.length;
    return Math.min(stands[index]?.last ?? index, next - 1);
  };

  const moves = (index: number): boolean => {
    const { entry, to } = timeline.segments[index] ?? {};
    return Object.entries(to ?? {}).some(([key, value]) => !Object.is(value, entry?.[key]));
  };

  /**
   * The first part from a part on in which the picture stands still, or in which the scene asks. If
   * the picture moves under all of the caption, it is the last part with this caption.
   */
  const restOf = (index: number): number => {
    let rest = index;
    while (rest < lastWith(index) && moves(rest) && parts[rest]?.ask === undefined) {
      rest += 1;
    }
    return rest;
  };

  /**
   * The part of a step to which a link and the buttons go. In the last step, the person plays with
   * the picture. So it is the first part that offers a control, and not a part before it that only
   * brings the picture into its place. A person who stands still there can then start at once.
   */
  const stopOf = (stepIndex: number): number => {
    const first = firstPart[stepIndex] ?? 0;
    const offers = (index: number) => (parts[index]?.controls.length ?? 0) > 0;
    const free = parts.findIndex((_, i) => i >= first && offers(i) && offers(restOf(i)));
    const isLast = stepIndex > 0 && stepIndex === definition.steps.length - 1;
    // The words before a question are a part of the question. Nobody must miss them.
    return isLast && free > first && parts[free]?.ask === undefined ? free : first;
  };

  /**
   * The first moment of a step at which the picture stands still and its caption is there. If the
   * picture always moves, it is the moment before the caption goes. A question waits at its start.
   */
  const stillOf = (stepIndex: number): number => {
    const stop = stopOf(stepIndex);
    const rest = restOf(stop);
    const [first, own, last] = [stop, rest, lastWith(stop)].map((i) => timeline.segments[i]);
    if (first === undefined || own === undefined || last === undefined) {
      return 0;
    }
    if (parts[rest]?.ask !== undefined) {
      return own.start;
    }
    const soft = (seconds: number): number =>
      Math.min(seconds, (last.end - first.start) * CAPTION_SOFT_PART);
    const [comes, goes] = [
      sumOf(first.start, soft(CAPTION_COMES)),
      sumOf(last.end, -soft(CAPTION_GOES)),
    ];
    return Math.min(moves(rest) ? own.end : Math.max(own.start, comes), own.end, goes);
  };

  const formulas = parts.some((part) => part.formula !== undefined);
  // Several parts of the page ask for the same moment. They share one calculation.
  let last: { readonly t: number; readonly overrides: Overrides; readonly frame: Frame } | null =
    null;

  return {
    id: definition.id,
    title: definition.title,
    sources: sourcesOf(definition),
    duration: timeline.duration,
    steps: definition.steps.map((step, stepIndex) => ({
      id: step.id,
      start: timeline.segments[stopOf(stepIndex)]?.start ?? 0,
      still: stillOf(stepIndex),
      end: timeline.segments[firstPart[stepIndex + 1] ?? -1]?.start ?? timeline.duration,
      title: step.title ?? null,
    })),
    controls,
    kept: controls
      .filter(
        (control) =>
          control.kind === "answer" || (control.kind === "direct" && control.sticky === true),
      )
      .map((control) => control.key),
    stage,
    canvas: definition.View !== undefined,
    more: controls.some((control) => control.kind !== "direct") || formulas,
    formulas,
    frame(t: number, overrides: Overrides): Frame {
      if (last !== null && last.t === t && last.overrides === overrides) {
        return last.frame;
      }
      const { index } = locate(timeline, t);
      const part = parts[index];
      const segment = timeline.segments[index];
      if (part === undefined || segment === undefined) {
        throw new Error(`Scene "${definition.id}" has no step ${index}.`);
      }
      // A value from the person counts only where the step offers its control.
      const params = takeOver(valuesAt(timeline, t), part.ranges, overrides);
      const model = definition.model(params);
      const caption = wordsOf(part.caption, () => model);
      const frame: Frame = {
        stepIndex: part.stepIndex,
        params,
        caption,
        change: changeAt(index, t, caption, overrides),
        formula: part.formula?.(model) ?? null,
        view: definition.View === undefined ? null : createElement(definition.View, { model }),
        overlay:
          definition.Overlay === undefined ? null : createElement(definition.Overlay, { model }),
        controls: part.controls,
        question: part.ask === undefined ? null : { key: part.ask, resumeAt: segment.end },
      };
      last = { t, overrides, frame };
      return frame;
    },
  };
}
