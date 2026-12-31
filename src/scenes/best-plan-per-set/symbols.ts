import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. */
export const tones = {
  table: "sym-1",
  part: "sym-2",
  answer: "sym-3",
  choice: "region",
  place: "ghost",
  text: "fg",
  dark: "dark",
  muted: "muted",
} as const satisfies Record<Tone, ColorToken>;
