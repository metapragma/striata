import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. The numbers and their pages have one color. The table and
 * the list with its rows have the other one. Cream is only for the number of look-ups.
 */
export const tones = {
  steps: "sym-1",
  table: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  empty: "ghost",
  button: "region",
  chosen: "muted",
} as const satisfies Record<Tone, ColorToken>;
