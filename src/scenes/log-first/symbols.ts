import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Only the price after a repair, and the order that is always safe, are cream. */
export const tones = {
  page: "sym-1",
  log: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  room: "ghost",
  hole: "bg",
  button: "region",
} as const satisfies Record<Tone, ColorToken>;
