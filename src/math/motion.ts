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

/**
 * Each number in `a` on its way to the same number in `b`. Both are objects or
 * lists of the same form, for example the places of a picture before and after a
 * change. Anything that is not a number stays as it is in `a`.
 */
export function mixAll<T>(a: T, b: T, k: number): T {
  if (typeof a === "number" && typeof b === "number") {
    return mix(a, b, k) as T;
  }
  if (typeof a !== "object" || a === null) {
    return a;
  }
  const mixed = Object.entries(a).map(([key, value]) => [key, mixAll(value, b[key as keyof T], k)]);
  return (Array.isArray(a) ? mixed.map(([, value]) => value) : Object.fromEntries(mixed)) as T;
}

/** Slow start and slow end, for progress from 0 to 1. */
export function smooth(k: number): number {
  const u = unit(k);
  return u * u * (3 - 2 * u);
}

/** As `smooth`, with a softer start and a softer end. For a large object on a long way. */
export function smoother(k: number): number {
  const u = unit(k);
  return u * u * u * (u * (6 * u - 15) + 10);
}

/** The progress of a part of a motion: 0 until the motion is at `from`, 1 when it is at `to`. */
export function within(progress: number, from: number, to: number): number {
  return unit((progress - from) / (to - from));
}

/**
 * True if something that starts at `from` has started. The time of a film can be a very small number and
 * not 0. Nobody can see a part that is so short, and it has no outline.
 */
export function hasStarted(from: number, now: number): boolean {
  return now - from > 1e-9;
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
