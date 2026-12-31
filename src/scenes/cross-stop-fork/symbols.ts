import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Each name has one color, and its line has the same color. Plum
 * is a function, and also a move that is allowed. Cream is only for the answer: how many functions stay.
 */
export const tones = {
  a: "sym-1",
  b: "sym-2",
  answer: "sym-3",
  function: "region",
  place: "ghost",
  button: "region",
  chosen: "muted",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
