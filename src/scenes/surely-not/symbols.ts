import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. The names in the list and the cells that they fill are one
 * partner. A name that somebody asks about is the other one. Cream is only for the sure answer.
 */
export const tones = {
  listed: "sym-1",
  asked: "sym-2",
  sure: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
