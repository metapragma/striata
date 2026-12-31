import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Pilots and flights have the colors of the join scene. */
export const tones = {
  pilot: "sym-1",
  flight: "sym-2",
  answer: "sym-3",
  condition: "region",
  empty: "ghost",
  edge: "axis",
  text: "fg",
  dark: "dark",
  muted: "muted",
} as const satisfies Record<Tone, ColorToken>;
