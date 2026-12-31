import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. */
export const tones = {
  ahead: "sym-1",
  behind: "sym-2",
  closed: "ghost",
  room: "border",
  text: "fg",
  dark: "dark",
  muted: "muted",
  answer: "sym-3",
  button: "region",
} as const satisfies Record<Tone, ColorToken>;
