import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Only the number "0 lines leave" is cream. */
export const tones = {
  left: "sym-1",
  right: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  ground: "bg",
  empty: "ghost",
  memory: "region",
} as const satisfies Record<Tone, ColorToken>;
