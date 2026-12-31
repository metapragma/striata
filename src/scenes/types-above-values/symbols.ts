import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. A type is coral, a value is celadon, and a line has the color of the thing
 * where it starts. Plum is a function. Cream is only for the answer: a type that is known before the run.
 */
export const tones = {
  type: "sym-1",
  value: "sym-2",
  answer: "sym-3",
  function: "region",
  place: "ghost",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
