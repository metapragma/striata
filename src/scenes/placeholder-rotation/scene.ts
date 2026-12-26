import { colored, num } from "../../ui/tex";
import { defineScene } from "../define";
import { model, type RotationModel, type RotationParams, TAU } from "./math";
import { symbols } from "./symbols";
import { View } from "./view";

const theta = colored(symbols.angle, "\\theta");
const rotated = colored(symbols.vector, "R_z(\\theta)\\,\\vec v");

function coordinates(m: RotationModel): string {
  const [x, y, z] = m.rotated;
  return `${rotated} = (${num(x)},\\ ${num(y)},\\ ${num(z)})`;
}

/**
 * A placeholder. It is not from a book and it teaches nothing new. It exists
 * to prove that the parts work together: pure math, a view, steps, a formula
 * with live numbers, a control, and the tests. Copy this folder for a new scene.
 */
export const scene = defineScene<RotationParams, RotationModel>({
  id: "placeholder-rotation",
  title: "Placeholder: rotate a vector",
  source: null,
  params: {
    angle: {
      initial: 0,
      control: { kind: "slider", label: "Angle θ in radians", min: 0, max: TAU, step: 0.01 },
    },
    circle: { initial: 0 },
  },
  steps: [
    {
      id: "vector",
      duration: 2,
      caption: "This is a placeholder scene. It starts with a vector v.",
      formula: (m) => `${theta} = ${num(m.angle)}, \\quad ${coordinates(m)}`,
    },
    {
      id: "rotate",
      duration: 4,
      to: { angle: TAU / 3 },
      caption: "Rotate v about the z axis by the angle θ.",
      formula: (m) => `${theta} = ${num(m.angle)}, \\quad ${coordinates(m)}`,
    },
    {
      id: "length",
      duration: 3,
      to: { circle: 1 },
      caption: "The length does not change. The tip of the vector stays on a circle.",
      formula: (m) => `\\lVert ${rotated} \\rVert = \\lVert \\vec v \\rVert = ${num(m.length)}`,
    },
  ],
  model,
  View,
});
