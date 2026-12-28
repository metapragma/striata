import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Only the number of pages is cream. */
export const tones = {
  row: "sym-1",
  sign: "sym-2",
  post: "quiet-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  page: "region",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
