import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. */
export const tones = {
  old: "sym-1",
  Ben: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  wall: "grid",
  button: "region",
  chosen: "muted",
} as const satisfies Record<Tone, ColorToken>;
