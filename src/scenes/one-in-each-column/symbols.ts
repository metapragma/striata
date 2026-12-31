import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Coral is an input: the name of a setting, or a statement.
 * Celadon is a value or a proof. Cream is only for the answer: how many there are.
 */
export const tones = {
  name: "sym-1",
  value: "sym-2",
  answer: "sym-3",
  empty: "ghost",
  card: "ghost",
  chosen: "region",
  dot: "axis",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
