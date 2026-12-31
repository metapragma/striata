import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. The flights link the other two tables, so they have the other
 * color, as in "count the rows". The two outer tables have one color: one of them is always on the
 * left, and one is always on the right. Cream is only for the rows of the answer and their number.
 */
export const tones = {
  outer: "sym-1",
  flight: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
