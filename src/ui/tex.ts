/**
 * Helpers to write TeX for a step's formula. No KaTeX import: a scene can use
 * this file.
 */
import type { SymbolToken } from "../design/tokens";
import { formatNumber } from "./format";

/**
 * Gives a part of a formula the color of a symbol slot. Use the same slot for
 * the object in the scene, so that the symbol and the object have one color.
 * Wrap a whole symbol with its index, for example `colored("sym-1", "v_1")`.
 */
export function colored(token: SymbolToken, tex: string): string {
  return `\\htmlClass{${token}}{${tex}}`;
}

/** A number for a formula, with a fixed count of decimals so that the width is stable. */
export function num(value: number, decimals = 2): string {
  if (Number.isNaN(value)) {
    return "\\text{undefined}";
  }
  if (!Number.isFinite(value)) {
    return value > 0 ? "\\infty" : "-\\infty";
  }
  return formatNumber(value, decimals);
}
