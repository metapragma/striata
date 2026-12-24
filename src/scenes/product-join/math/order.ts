/**
 * The order of the tuples on an axis, and small helpers for motion.
 *
 * Pure: no graphics, no DOM, and no random numbers. A "shuffle" is a fixed
 * order that depends only on a seed.
 */

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Limits a value to the range from 0 to 1. A value that is not a number counts as 0. */
export function unit(value: number): number {
  return Number.isNaN(value) ? 0 : clamp(value, 0, 1);
}

export function mix(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

/** Slow start and slow end, for progress from 0 to 1. */
export function smooth(k: number): number {
  const u = unit(k);
  return u * u * (3 - 2 * u);
}

/**
 * The progress of one item when `count` items start one after the other.
 * Item `index` starts when the item before it has done 1 / `overlap` of its
 * way. At progress 0 no item has started. At progress 1 all items are done.
 */
export function staggered(progress: number, index: number, count: number, overlap = 1): number {
  const each = Math.max(overlap, 1e-9);
  const slots = Math.max(count - 1, 0) + each;
  return unit((unit(progress) * slots - index) / each);
}

/**
 * A fixed order of n items for a seed: `position[i]` is the place of item i.
 * Seed 0 gives the original order. Every other seed gives an order that is
 * not the original order (if n is 2 or more). The same n and seed always give
 * the same order.
 */
export function permutation(n: number, seed: number): readonly number[] {
  const count = Math.max(0, Math.trunc(n));
  const position = Array.from({ length: count }, (_, i) => i);
  const key = Math.trunc(seed);
  if (key === 0 || count < 2) {
    return position;
  }
  // A small generator of numbers that look random but are fixed by the seed.
  let state = (Math.imul(key, 0x9e3779b1) ^ 0x85ebca6b) >>> 0;
  const next = (bound: number): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 0x1_0000_0000) * bound);
  };
  for (let i = count - 1; i > 0; i -= 1) {
    const j = next(i + 1);
    const a = position[i] ?? i;
    position[i] = position[j] ?? j;
    position[j] = a;
  }
  if (position.every((place, i) => place === i)) {
    // The generator gave the original order. Move every item one place on.
    return position.map((_, i) => (i + 1) % count);
  }
  return position;
}

/**
 * The place of each of n items for an order value that can be between two
 * seeds. At a whole number the items are in the order of that seed. Between
 * two whole numbers each item moves in a straight line from one place to the
 * other.
 */
export function places(n: number, order: number): readonly number[] {
  const value = Number.isFinite(order) ? Math.max(order, 0) : 0;
  const low = Math.floor(value);
  const k = value - low;
  const from = permutation(n, low);
  if (k === 0) {
    return from;
  }
  const to = permutation(n, low + 1);
  return from.map((place, i) => mix(place, to[i] ?? place, k));
}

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
