import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Coral is a field that the type names itself. Celadon is its rest:
 * the closed tile, and each field that the rest holds.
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
