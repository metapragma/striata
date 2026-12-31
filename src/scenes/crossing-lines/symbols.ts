import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. The rows and their blocks have the color of the blocks in
 * "you pay for the jump", and the way of the index has the color of the jump. Cream is only for the
 * number of the blocks that a question reads, and for the name of the bill with the number of rows
 * from which the index is too slow.
 */
export const tones = {
  row: "sym-1",
  index: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
