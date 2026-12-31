import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. A mark and a lock have the color of their person. */
export const tones = {
  Ada: "sym-1",
  Ben: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  edge: "axis",
  button: "region",
  chosen: "muted",
} as const satisfies Record<Tone, ColorToken>;
