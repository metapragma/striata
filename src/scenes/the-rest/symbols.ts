import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Coral is the field that the function names. Celadon is all other
 * fields: each one of them, and the one closed tile that stands for them.
 */
export const tones = {
  set: "sym-1",
  kept: "sym-2",
  answer: "sym-3",
  clash: "fg",
  empty: "ghost",
  button: "region",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
