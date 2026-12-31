import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. */
export const tones = {
  write: "sym-1",
  read: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  idle: "axis",
  empty: "ghost",
  ground: "bg",
} as const satisfies Record<Tone, ColorToken>;
