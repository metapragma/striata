import type { ColorToken, SymbolToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * Which color slot each symbol of this scene uses. The formulas and the views
 * both read this table, so a symbol and its object always have the same color.
 */
export const symbols = {
  /** The relation pilot, its tuples and its attribute names. */
  pilot: "sym-1",
  /** The relation flies, its tuples and its attribute names. */
  flies: "sym-2",
  /** The test: the condition θ, its signs and its constants, and the operators σ and ⋈. */
  test: "sym-3",
} as const satisfies Record<string, SymbolToken>;

/** The token of each tone of the model. */
export const tones = {
  pilot: symbols.pilot,
  flies: symbols.flies,
  test: symbols.test,
  /** The outline of a cell that is in the result. */
  result: "fg",
  line: "border",
  muted: "muted",
  text: "fg",
} as const satisfies Record<Tone, ColorToken>;
