import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Coral is the first length, and celadon is the second one. A number that
 * belongs to none of them has no partner color: n, and the length that the code promises. Cream is only for two
 * equal results.
 */
export const tones = {
  first: "sym-1",
  second: "sym-2",
  number: "axis",
  answer: "sym-3",
  machine: "region",
  place: "ghost",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
