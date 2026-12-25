/**
 * The set of cells that the person marks. The helpers for motion and order are
 * in `src/math/motion.ts`. The scene reads them from here.
 *
 * Pure: no graphics, no DOM.
 */
import { clamp } from "../../../math/motion";

export { clamp, mix, permutation, places, smooth, staggered, unit } from "../../../math/motion";

/** The size of the set of marks. A mark is one bit, so 42 cells fit in a number without loss. */
export const MARK_COLUMNS = 6;
export const MARK_ROWS = 7;
export const MARK_LIMIT = 2 ** (MARK_COLUMNS * MARK_ROWS) - 1;

function markBit(i: number, j: number): number {
  return 2 ** (i * MARK_ROWS + j);
}

/** True if [i, j] names a cell that a mark can be on: two whole numbers in the range. */
function isCell(i: number, j: number): boolean {
  return (
    Number.isInteger(i) &&
    Number.isInteger(j) &&
    i >= 0 &&
    i < MARK_COLUMNS &&
    j >= 0 &&
    j < MARK_ROWS
  );
}

/** True if the cell [i, j] is in the set of marks. */
export function hasMark(marks: number, i: number, j: number): boolean {
  if (!isCell(i, j)) {
    return false;
  }
  const set = clamp(Math.trunc(Number.isFinite(marks) ? marks : 0), 0, MARK_LIMIT);
  return Math.floor(set / markBit(i, j)) % 2 === 1;
}

/** The set of marks with the cell [i, j] added if it was not in it, and removed if it was. */
export function toggleMark(marks: number, i: number, j: number): number {
  const set = clamp(Math.trunc(Number.isFinite(marks) ? marks : 0), 0, MARK_LIMIT);
  if (!isCell(i, j)) {
    return set;
  }
  return hasMark(set, i, j) ? set - markBit(i, j) : set + markBit(i, j);
}
