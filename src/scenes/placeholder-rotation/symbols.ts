import type { SymbolToken } from "../../design/tokens";

/**
 * Which color slot each symbol of this scene uses. The formulas and the view
 * both read this table, so a symbol and its object always have the same color.
 */
export const symbols = {
  vector: "sym-1",
  angle: "sym-2",
} as const satisfies Record<string, SymbolToken>;
