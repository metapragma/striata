import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. The rows of the pilots are one partner, as in the other
 * scenes with pilots. The list of flights is the other one. Cream is only for the answer.
 */
export const tones = {
  pilot: "sym-1",
  listed: "sym-2",
  answer: "sym-3",
  taken: "region",
  empty: "ghost",
  edge: "axis",
  text: "fg",
  dark: "dark",
  muted: "muted",
} as const satisfies Record<Tone, ColorToken>;
