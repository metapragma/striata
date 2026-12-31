import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math/tones";

/** The token of each tone of the drawing. Only the newest value is cream: it is the right answer. */
export const tones = {
  copy: "sym-1",
  read: "sym-2",
  machine: "ghost",
  group: "region",
  cover: "region",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
} as const satisfies Record<Tone, ColorToken>;
