import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. The bread has the color of Ben, who brings it. */
export const tones = {
  start: "region",
  Ada: "sym-1",
  Ben: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  button: "region",
  chosen: "muted",
} as const satisfies Record<Tone, ColorToken>;
