import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math/tones";

/**
 * The token of each tone of the drawing. The languages have the color that they have in "Join: count the
 * rows". The pilot is in both lists, so the pilot has none of the two colors.
 */
export const tones = {
  language: "sym-1",
  plane: "sym-2",
  pilot: "region",
  answer: "sym-3",
  empty: "ghost",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
