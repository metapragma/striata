import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Coral is the type that goes in, and celadon is the type that
 * comes out. Plum is a line of the code. Cream is only for the answer: the one type with its holes.
 */
export const tones = {
  input: "sym-1",
  result: "sym-2",
  answer: "sym-3",
  line: "region",
  empty: "ghost",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
