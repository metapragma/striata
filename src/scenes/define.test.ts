import { describe, expect, it } from "vitest";
import { defineScene } from "./define";
import type { Control, SceneDefinition } from "./types";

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

const CONTROL: Control = { label: "x", min: 0, max: 10, step: 0.1 };

describe("defineScene", () => {
  it("gives the steps with their start times, and the controls", () => {
    const scene = defineScene(definition(CONTROL));
    expect(scene.duration).toBe(4);
    expect(scene.steps).toEqual([
      { id: "first", start: 0 },
      { id: "second", start: 2 },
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
