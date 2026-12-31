import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. A program, its table and its part of the memory have one
 * color. Cream is only for the place in the memory, or for the word that says that there is none.
 */
export const tones = {
  clock: "sym-1",
  mail: "sym-2",
  system: "region",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
