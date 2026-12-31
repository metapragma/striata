import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Coral is the first order of the code and what it makes, and
 * celadon is the new order. Cream is only for the answer: what is equal in both.
 */
export const tones = {
  first: "sym-1",
  other: "sym-2",
  answer: "sym-3",
  start: "ghost",
  wire: "axis",
  text: "fg",
  dark: "dark",
  ground: "bg",
} as const satisfies Record<Tone, ColorToken>;
