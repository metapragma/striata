import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math/tones";

/**
 * The token of each tone of the drawing. As in "Scheduling: who goes first?": work has one color, and
 * waiting has the other one. Cream is only for the waiting of all requests together.
 */
export const tones = {
  work: "sym-1",
  wait: "sym-2",
  free: "region",
  empty: "ghost",
  answer: "sym-3",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
