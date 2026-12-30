import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Three people have one color: their names tell who they are. */
export const tones = {
  person: "sym-1",
  price: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  button: "region",
} as const satisfies Record<Tone, ColorToken>;
