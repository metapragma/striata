import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math/tones";

/** The token of each tone of the drawing. Only a line that is final is cream. */
export const tones = {
  line: "sym-1",
  leader: "sym-2",
  machine: "ghost",
  final: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
} as const satisfies Record<Tone, ColorToken>;
