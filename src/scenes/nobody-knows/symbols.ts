import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math/tones";

/** The token of each tone of the drawing. Only the action that is safe is cream. */
export const tones = {
  machine: "sym-1",
  desk: "sym-2",
  card: "ghost",
  hole: "bg",
  cover: "region",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
} as const satisfies Record<Tone, ColorToken>;
