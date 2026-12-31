import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. */
export const tones = {
  airline: "sym-1",
  phone: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  button: "region",
  chosen: "muted",
} as const satisfies Record<Tone, ColorToken>;
