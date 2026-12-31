import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. A clock, its table and its pages have one color. Cream is
 * only for the place in the memory, or for the word that says that the program is stopped.
 */
export const tones = {
  clock: "sym-1",
  second: "sym-2",
  system: "region",
  other: "grid",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
