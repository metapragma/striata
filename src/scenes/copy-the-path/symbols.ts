import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Only the number of new blocks is cream. */
export const tones = {
  block: "sym-1",
  "quiet block": "quiet-1",
  start: "sym-2",
  "quiet start": "quiet-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  button: "region",
} as const satisfies Record<Tone, ColorToken>;
