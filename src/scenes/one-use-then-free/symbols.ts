import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Each program has at most two names, and each name has one color:
 * in the code, for its box in memory, and for the line between them. Cream is only for the answer: how
 * many boxes stay in memory.
 */
export const tones = {
  first: "sym-1",
  second: "sym-2",
  answer: "sym-3",
  cover: "ghost",
  button: "region",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
