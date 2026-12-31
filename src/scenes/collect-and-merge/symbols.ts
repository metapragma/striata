import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing, as in "more than memory holds": a row in memory is bright,
 * and so is a run that was written just now. The other rows on the disk are quiet, and a row that a
 * merge has written has the other color. Cream is only
 * for the row that a search has found.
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
