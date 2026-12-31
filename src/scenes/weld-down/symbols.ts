import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Each of the two types has one color, in the graph and in
 * its text. Plum is the block of the tiles that are equal. Cream is only for what the equation says:
 * the types at the end, or why no type fits.
 */
export const tones = {
  left: "sym-1",
  right: "sym-2",
  answer: "sym-3",
  block: "region",
  place: "ghost",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
