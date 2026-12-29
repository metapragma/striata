import { createElement } from "react";
import { type Overrides, type Range, takeOver } from "../timeline/takeover";
import { compile, locate, type Values, valuesAt } from "../timeline/timeline";
import type { Frame, ParamSpec, Scene, SceneControl, SceneDefinition } from "./types";

/**
 * Turns a definition into a scene that the player can show. Throws an error
 * if the steps cannot make a timeline, or if a control has no valid range.
 */
export function defineScene<P extends Values, M>(definition: SceneDefinition<P, M>): Scene {
  const specs = Object.entries<ParamSpec>(definition.params);

  const initial = Object.fromEntries(specs.map(([key, spec]) => [key, spec.initial])) as P;
  const timeline = compile(initial, definition.steps);

  const controls: SceneControl[] = [];
  const ranges: Record<string, Range> = {};
  for (const [key, spec] of specs) {
    if (spec.control !== undefined) {
      const { min, max, step } = spec.control;
      if (!(min < max) || !(step > 0)) {
        throw new Error(
          `Scene "${definition.id}": the control of "${key}" needs min < max and step > 0.`,
        );
      }
      controls.push({ key, initial: spec.initial, ...spec.control });
      ranges[key] = { min: spec.control.min, max: spec.control.max };
    }
  }

  // Several parts of the page ask for the same moment. They share one calculation.
  let last: { readonly t: number; readonly overrides: Overrides; readonly frame: Frame } | null =
    null;

  return {
    id: definition.id,
    title: definition.title,
    source: definition.source,
    duration: timeline.duration,
    steps: timeline.segments.map((segment) => ({ id: segment.id, start: segment.start })),
    controls,
    frame(t: number, overrides: Overrides): Frame {
      if (last !== null && last.t === t && last.overrides === overrides) {
        return last.frame;
      }
      const { index } = locate(timeline, t);
      const step = definition.steps[index];
      if (step === undefined) {
        throw new Error(`Scene "${definition.id}" has no step ${index}.`);
      }
      const params = takeOver(valuesAt(timeline, t), ranges, overrides);
      const model = definition.model(params);
      const frame: Frame = {
        stepIndex: index,
        params,
        caption: step.caption,
        formula: step.formula?.(model) ?? null,
        view: createElement(definition.View, { model }),
      };
      last = { t, overrides, frame };
      return frame;
    },
  };
}
