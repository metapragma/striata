import { createElement } from "react";
import { smooth } from "../math/motion";
import { type Overrides, type Range, takeOver } from "../timeline/takeover";
import { compile, locate, type Step, sumOf, type Values, valuesAt } from "../timeline/timeline";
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

/** For a scene that makes its beats with a function, and for its tests. */
export type { Beat, Frame } from "./types";

const DEFAULT_STAGE: StageOptions = { frame: "axes", camera: "free" };

/**
 * Seconds. A new caption in the picture comes softly in this time. An old one
 * goes at once, so the end of each step still has all of its words.
 */
const CAPTION_COMES = 0.25;

/** The count of the letters at the start of `after` that `before` has too, up to the end of a word. */
function sameStart(before: string, after: string): number {
  const [old, words] = [before, after].map((text) => text.split(/\b/)) as [string[], string[]];
  const same = words.findIndex((word, i) => word !== old[i]);
  return words.slice(0, same < 0 ? words.length : same).join("").length;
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
      ranges[key] = rangeOf(definition.id, key, spec.control);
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
  const wordsOf = (words: Words<M>, model: M): string =>
    typeof words === "function" ? words(model) : words;

  // For each part, the first part with the same caption. The caption came there.
  const cameAt: number[] = [];
  parts.forEach(({ caption }, index) => {
    cameAt.push(parts[index - 1]?.caption === caption ? (cameAt[index - 1] ?? 0) : index);
  });
  /** The time at which all of the caption of a part shows. */
  const captionIsThere = (index: number): number => {
    const first = cameAt[index] ?? 0;
    const start = timeline.segments[first]?.start ?? 0;
    return stage.caption === "picture" && first > 0 ? sumOf(start, CAPTION_COMES) : start;
  };

  /** The words that the page showed just before the caption of a part came. */
  const wordsBefore = (index: number, overrides: Overrides): string => {
    const old = (cameAt[index] ?? 0) - 1;
    const [part, segment] = [parts[old], timeline.segments[old]];
    return part === undefined || segment === undefined
      ? ""
      : wordsOf(part.caption, definition.model(takeOver(segment.to, part.ranges, overrides)));
  };

  // Several parts of the page ask for the same moment. They share one calculation.
  let last: { readonly t: number; readonly overrides: Overrides; readonly frame: Frame } | null =
    null;

  return {
    id: definition.id,
    title: definition.title,
    source: definition.source,
    duration: timeline.duration,
    steps: definition.steps.map((step, stepIndex) => {
      const first = firstPart[stepIndex] ?? 0;
      return {
        id: step.id,
        start: Math.max(timeline.segments[first]?.start ?? 0, captionIsThere(first)),
        end: timeline.segments[firstPart[stepIndex + 1] ?? -1]?.start ?? timeline.duration,
        title: step.title ?? null,
      };
    }),
    controls,
    kept: controls
      .filter(
        (control) =>
          control.kind === "answer" || (control.kind === "direct" && control.sticky === true),
      )
      .map((control) => control.key),
    stage,
    canvas: definition.View !== undefined,
    more:
      controls.some((control) => control.kind !== "direct") ||
      parts.some((part) => part.formula !== undefined),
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
      const caption = wordsOf(part.caption, model);
      const missing = Math.max(0, captionIsThere(index) - t);
      const frame: Frame = {
        stepIndex: part.stepIndex,
        params,
        caption,
        fresh: {
          from: missing > 0 ? sameStart(wordsBefore(index, overrides), caption) : 0,
          strength: smooth(1 - missing / CAPTION_COMES),
        },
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
