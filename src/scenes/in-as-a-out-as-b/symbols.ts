import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. */
export const tones = {
  program: "sym-1",
  kernel: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  cpu: "region",
  button: "region",
} as const satisfies Record<Tone, ColorToken>;
