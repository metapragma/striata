import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Each of the two inputs has one color, and a wire has the
 * color of its input. Plum is a function. Cream is only for the answer: how many functions there are,
 * and what the closed function returns.
 */
export const tones = {
  first: "sym-1",
  second: "sym-2",
  answer: "sym-3",
  function: "region",
  place: "ghost",
  inside: "bg",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
