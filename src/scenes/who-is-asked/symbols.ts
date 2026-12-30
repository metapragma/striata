import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math/tones";

/** The token of each tone of the drawing. Only the number of machines is cream. */
export const tones = {
  row: "sym-1",
  list: "sym-2",
  machine: "ghost",
  hole: "bg",
  question: "region",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
} as const satisfies Record<Tone, ColorToken>;
