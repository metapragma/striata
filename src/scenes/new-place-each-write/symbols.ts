import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. A word in a page is coral, as a block in the scenes about
 * disks. Cream is only for the word that a program gets back.
 */
export const tones = {
  word: "sym-1",
  map: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  button: "region",
} as const satisfies Record<Tone, ColorToken>;
