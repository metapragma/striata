import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Coral is the first of two terms, with its way and its end, and
 * celadon is the second one. Cream is only for the answer: the end that both have.
 */
export const tones = {
  one: "sym-1",
  two: "sym-2",
  answer: "sym-3",
  term: "region",
  step: "axis",
  text: "fg",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
