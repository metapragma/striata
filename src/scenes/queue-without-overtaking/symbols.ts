import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. */
export const tones = {
  writer: "sym-1",
  reader: "sym-2",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  answer: "sym-3",
  button: "region",
} as const satisfies Record<Tone, ColorToken>;
