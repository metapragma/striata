import type { ColorToken, SymbolToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * Which color slot each symbol of this scene uses. The slots are the same as
 * in the scene "Product and join": a relation has one color in all scenes.
 */
export const symbols = {
  /** The relation pilot, its tuples and its attribute names. */
  pilot: "sym-1",
  /** The relation flies, its tuples and its attribute names. */
  flies: "sym-2",
  /** The test: the operator ⋈, its condition, and the lines of the pairs that pass. */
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
