import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. */
export const tones = {
  file: "sym-2",
  block: "sym-1",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  memory: "ghost",
  button: "region",
  chosen: "muted",
} as const satisfies Record<Tone, ColorToken>;
