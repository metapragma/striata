import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. A lock has the color of the person who holds it. */
export const tones = {
  Ada: "sym-1",
  Ben: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  button: "region",
} as const satisfies Record<Tone, ColorToken>;
