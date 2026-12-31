import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. The memory of the block has one color: its frame, its box, and its
 * name in a type. So a person sees if a type says where a pointer leads. The value that leaves has the other
 * color. Cream is only for the answer: the word on the arrow that says what a call reads.
 */
export const tones = {
  memory: "sym-1",
  value: "sym-2",
  empty: "ghost",
  answer: "sym-3",
  button: "region",
  ink: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
