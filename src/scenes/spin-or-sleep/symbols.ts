import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. The lock has the color of the person who holds it. */
export const tones = {
  Ada: "sym-1",
  Ben: "sym-2",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  kernel: "muted",
  music: "grid",
  button: "region",
} as const satisfies Record<Tone, ColorToken>;
