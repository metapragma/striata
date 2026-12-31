import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. A row in memory is bright, and a row on the disk is quiet.
 * A row in the output has the other color. Cream is only for the number of the pages.
 */
export const tones = {
  row: "sym-1",
  out: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
