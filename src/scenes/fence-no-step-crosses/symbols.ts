import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. A step has the color of the robot that does it. */
export const tones = {
  robot: "sym-1",
  set: "sym-2",
  answer: "sym-3",
  board: "grid",
  hole: "dark",
  button: "region",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
