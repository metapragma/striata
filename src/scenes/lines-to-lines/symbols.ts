import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. Coral is the module with one list, and celadon is the one with
 * two lists. Plum is a button that is pressed. Cream is only for the answer: the lines that show that no
 * user can tell the modules apart.
 */
export const tones = {
  one: "sym-1",
  two: "sym-2",
  answer: "sym-3",
  pressed: "region",
  button: "ghost",
  line: "muted",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
