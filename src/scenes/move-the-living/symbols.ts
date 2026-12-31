import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. A word in a page is coral, as in the scene before. A copy is
 * celadon while the scene talks about its move. Cream is only for the price.
 */
export const tones = {
  word: "sym-1",
  copy: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  button: "region",
} as const satisfies Record<Tone, ColorToken>;
