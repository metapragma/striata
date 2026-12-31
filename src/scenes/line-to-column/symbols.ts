import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math/tones";

/** The token of each tone of the drawing. An id has the color of the row that it names. */
export const tones = {
  trainee: "sym-1",
  teacher: "sym-2",
  empty: "ghost",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
