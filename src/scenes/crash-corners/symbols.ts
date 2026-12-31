import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Only the lines of the best orders are cream. */
export const tones = {
  file: "sym-2",
  block: "sym-1",
  map: "region",
  answer: "sym-3",
  empty: "ghost",
  room: "ghost",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
