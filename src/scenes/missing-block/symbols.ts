import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/** The token of each tone of the drawing. Only a row that the other disks give back is cream. */
export const tones = {
  data: "sym-1",
  extra: "sym-2",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
  muted: "muted",
  empty: "ghost",
  column: "region",
} as const satisfies Record<Tone, ColorToken>;
