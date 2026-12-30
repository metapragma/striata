import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. This scene has no cream part: it ends in a comparison. */
export const tones = {
  pilot: "sym-1",
  flight: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  ground: "bg",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
