import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math/tones";

/** The token of each tone of the drawing. Cream is only for the number of the result. */
export const tones = {
  city: "sym-1",
  flight: "sym-2",
  start: "region",
  empty: "ghost",
  answer: "sym-3",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
