/**
 * The person can take control of a value that the timeline directs. A value
 * under the person's control ignores the timeline until it is released.
 *
 * Pure: no graphics, no DOM.
 */
import type { Values } from "./timeline";

export interface Range {
  readonly min: number;
  readonly max: number;
}

/** Values that the person has set. Keys are names of directed values. */
export type Overrides = Readonly<Record<string, number>>;

/**
 * Replaces directed values with the person's values. Only a key with a range
 * can be replaced, and the person's value is limited to that range.
 */
export function takeOver<V extends Values>(
  directed: V,
  ranges: Readonly<Record<string, Range | undefined>>,
  overrides: Overrides,
): V {
  let result: Record<string, number> | null = null;
  for (const [key, value] of Object.entries(overrides)) {
    const range = Object.hasOwn(ranges, key) ? ranges[key] : undefined;
    if (range === undefined || !Object.hasOwn(directed, key) || !Number.isFinite(value)) {
      continue;
    }
    result ??= { ...directed };
    result[key] = Math.min(Math.max(value, range.min), range.max);
  }
  return result === null ? directed : (result as V);
}
