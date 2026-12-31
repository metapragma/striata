import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. As in "Scheduling: who goes first?": work has one color, and waiting the other one. */
export const tones = {
  work: "sym-1",
  wait: "sym-2",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  button: "region",
  chosen: "muted",
} as const satisfies Record<Tone, ColorToken>;
