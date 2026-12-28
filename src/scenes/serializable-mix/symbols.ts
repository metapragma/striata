import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Only the order that a mix is equal to is cream. */
export const tones = {
  Ada: "sym-1",
  Ben: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  ground: "bg",
  empty: "ghost",
  button: "region",
} as const satisfies Record<Tone, ColorToken>;
