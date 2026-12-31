/**
 * Neighbours in a row of things, for example entries of an index, and how a click changes them.
 *
 * Pure: no graphics, no DOM.
 */

/** Neighbours in a row, from the first one to the last one. The numbers start at 1. `from` is never larger than `to`. */
export interface Range {
  readonly from: number;
  readonly to: number;
}

/** The range between two places, in any order. */
export const rangeOf = (a: number, b: number): Range => ({
  from: Math.min(a, b),
  to: Math.max(a, b),
});

export const isIn = ({ from, to }: Range, place: number): boolean => from <= place && place <= to;
export const lengthOf = ({ from, to }: Range): number => to - from + 1;

/** The range after a click on one of the `count` things in the row. Each range can be reached with clicks. */
export function rangeAfter({ from, to }: Range, place: number, count: number): Range {
  if (place < from) {
    return { from: place, to };
  }
  if (place > to) {
    return { from, to: place };
  }
  // A click on the only one: all of them. On an end: only this one is left.
  // In the middle: the nearer end comes to it.
  if (from === to) {
    return { from: 1, to: count };
  }
  if (place === from || place === to) {
    return { from: place, to: place };
  }
  return place - from <= to - place ? { from: place, to } : { from, to: place };
}
