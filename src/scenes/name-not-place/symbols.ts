import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Rows and signs have the colors of the scene about the B-tree. */
export const tones = {
  row: "sym-1",
  entry: "sym-2",
  answer: "sym-3",
  choice: "region",
  place: "ghost",
  text: "fg",
  dark: "dark",
  muted: "muted",
  quiet: "axis",
} as const satisfies Record<Tone, ColorToken>;
