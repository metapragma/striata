import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. A row has the same color in the table and in the index. A
 * jump has the color of the jumps on the disk. Cream is only for the number of the pieces.
 */
export const tones = {
  row: "sym-1",
  jump: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
} as const satisfies Record<Tone, ColorToken>;
