import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Each of the two types has one color: in the code, in the box, and
 * in the note of a pointer. So a note that is false has another color than its box. Cream is only for the
 * answer: how many notes are false.
 */
export const tones = {
  number: "sym-1",
  text: "sym-2",
  empty: "ghost",
  answer: "sym-3",
  button: "region",
  ink: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
