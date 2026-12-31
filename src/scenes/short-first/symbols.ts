import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. The own work of a job has one color, and its waiting has the other one. */
export const tones = {
  work: "sym-1",
  wait: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  button: "region",
  chosen: "muted",
} as const satisfies Record<Tone, ColorToken>;
