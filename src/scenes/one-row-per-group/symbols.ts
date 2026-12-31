import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Only the number of the groups is cream. Each group is a row of the result. */
export const tones = {
  pilot: "sym-1",
  flight: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
