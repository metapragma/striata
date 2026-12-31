import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. A block has the color of the blocks in "you pay for the
 * jump", and a read from the disk has the color of the jump. Cream is only for the number of the reads.
 */
export const tones = {
  block: "sym-1",
  read: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
