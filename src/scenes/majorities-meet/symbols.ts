import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math/tones";

/** The token of each tone of the drawing. Only the base that the reader takes is cream. */
export const tones = {
  copy: "sym-1",
  read: "sym-2",
  machine: "ghost",
  hole: "bg",
  group: "region",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
} as const satisfies Record<Tone, ColorToken>;
