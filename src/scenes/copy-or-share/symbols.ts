import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Celadon is what belongs to the inner function: `y`, its type and
 * the arrow. Coral is what belongs to the code around it: `x` and its type. Plum is the block of the tiles
 * that are equal, as in the scene about equal types.
 */
export const tones = {
  own: "sym-2",
  outer: "sym-1",
  answer: "sym-3",
  known: "grid",
  clash: "fg",
  block: "region",
  ground: "ghost",
  button: "region",
  text: "fg",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
