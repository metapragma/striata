import type { ColorToken, SymbolToken } from "../../design/tokens";
import type { Tone } from "./math";

/** Which color slot each symbol of this scene uses, in the formulas and in the picture. */
export const symbols = {
  cell: "sym-2",
  side: "sym-1",
  answer: "sym-3",
} as const satisfies Record<string, SymbolToken>;

/** The token of each tone of the drawing. */
export const tones = {
  cell: symbols.cell,
  quiet: "quiet-2",
  side: symbols.side,
  answer: symbols.answer,
  text: "fg",
  dark: "dark",
  muted: "muted",
  ground: "bg",
} as const satisfies Record<Tone, ColorToken>;
