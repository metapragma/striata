import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. The index has one color as a number in the grid and as a
 * word in the program, and so does the length with its cells. Cream is only for the number of the
 * runs that find no cell.
 */
export const tones = {
  index: "sym-1",
  length: "sym-2",
  answer: "sym-3",
  test: "region",
  empty: "ghost",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
