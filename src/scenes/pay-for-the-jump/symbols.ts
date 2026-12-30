import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Cream is only for two times: the one that the scene
 * asks for, and the one of the file that the person has cut.
 */
export const tones = {
  block: "sym-1",
  jump: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
} as const satisfies Record<Tone, ColorToken>;
