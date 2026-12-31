import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. The pages, and the digits of a page, have one color. The table
 * with its directory has the other one. Cream is only for the number of entries.
 */
export const tones = {
  page: "sym-1",
  table: "sym-2",
  answer: "sym-3",
  text: "fg",
  muted: "muted",
  dark: "dark",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
