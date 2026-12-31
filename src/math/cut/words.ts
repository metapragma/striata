/** A word in a cell that changes to another word. */
import { smooth, within } from "../motion";

/** In the middle of a change, no word is there. */
export interface Word {
  readonly text: string;
  readonly strength: number;
}

/**
 * The word of a cell on the way from one word to another one: `k` goes from 0 to 1. The new word
 * starts to come at `comes`, which is after the middle.
 */
export function turn(before: string, after: string, k: number, comes = 0.55): Word {
  if (before === after) {
    return { text: after, strength: 1 };
  }
  return k < 0.5
    ? { text: before, strength: 1 - smooth(within(k, 0, 0.45)) }
    : { text: after, strength: smooth(within(k, comes, 1)) };
}
