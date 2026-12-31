import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. The places take turns with the two colors, so the old box and the new
 * one always have different colors. The quiet form of a color is a box that only waits. Cream is only for the
 * answer, the price of a way: how many boxes there are, and how many copies.
 */
export const tones = {
  even: "sym-1",
  odd: "sym-2",
  ground: "axis",
  answer: "sym-3",
  button: "region",
  ink: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
