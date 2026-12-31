import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. A cell that the question needs has the color of the rows in
 * the scenes about the index, and a block that was read has the color of a read from the disk. Cream
 * is only for the number of the blocks that a question reads.
 */
export const tones = {
  cell: "sym-1",
  read: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
} as const satisfies Record<Tone, ColorToken>;
