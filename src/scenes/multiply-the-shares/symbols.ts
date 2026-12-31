import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. The two columns of the table are the two partners. Cream is
 * only for the rows that match both conditions, and for their number.
 */
export const tones = {
  base: "sym-1",
  language: "sym-2",
  answer: "sym-3",
  text: "fg",
  muted: "muted",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
