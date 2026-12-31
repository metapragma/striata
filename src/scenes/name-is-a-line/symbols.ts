import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Only the number of lines to the file is cream. */
export const tones = {
  name: "sym-1",
  file: "sym-2",
  answer: "sym-3",
  program: "region",
  empty: "ghost",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
