/** Small helpers for motion. Pure: no graphics, no DOM. */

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
