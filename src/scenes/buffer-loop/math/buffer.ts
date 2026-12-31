/** The lists of uses, the rules for the block that must go, and how long each block stays in the memory. */

export const BLOCKS = [1, 2, 3, 4, 5, 6] as const;

/** Each number is a use of the block with this number. */
export const LISTS = {
  /** A join reads the same six blocks three times. */
  loop: [1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6],
  /** The blocks 1 and 4 are used more than all others. */
  favourites: [1, 2, 3, 1, 4, 1, 4, 2, 5, 1, 2, 1, 6, 4, 5, 4, 1, 4],
  /** One program reads 1, 2, 3 in a loop, and another one 4, 5, 6. They take turns. */
  programs: [1, 4, 2, 5, 3, 6, 1, 4, 2, 5, 3, 6, 1, 4, 2, 5, 3, 6],
} as const satisfies Record<string, readonly number[]>;
export type ListId = keyof typeof LISTS;
export const LIST_IDS = ["loop", "favourites", "programs"] as const satisfies readonly ListId[];

/** All lists have the same length. */
export const USES = LISTS.loop.length;

/** Which block must go when a new one needs its place. */
export const RULES = ["LRU", "MRU", "FIFO", "best"] as const;
export type Rule = (typeof RULES)[number];

export interface Setting {
  readonly list: ListId;
  readonly rule: Rule;
  /** For how many blocks the memory has a place. */
  readonly places: number;
}

/** The number of the next use of the same block, from 1. After the last one: one more than all uses. */
export const nextUse = (list: ListId, use: number): number => {
  const next = LISTS[list].findIndex((block, i) => i >= use && block === LISTS[list][use - 1]);
  return next < 0 ? USES + 1 : next + 1;
};

/** The number of the last use of the same block before this one. 0: there is none. */
export const lastUse = (list: ListId, use: number): number =>
  LISTS[list].slice(0, use - 1).lastIndexOf(LISTS[list][use - 1] as never) + 1;

/** A block in the memory: when it came, and its last use. */
interface Guest {
  readonly came: number;
  readonly used: number;
}
/** The block with the largest value goes. */
const REASONS: Readonly<Record<Rule, (guest: Guest, list: ListId) => number>> = {
  LRU: ({ used }) => -used,
  MRU: ({ used }) => used,
  FIFO: ({ came }) => -came,
  best: ({ used }, list) => nextUse(list, used),
};

/**
 * For each use, how many uses long its block is in the memory from this use on. The stay ends at the
 * next use of the block, at the use that takes its place, or at the end of the list.
 */
export function staysOf({ list, rule, places }: Setting): readonly number[] {
  const stays = LISTS[list].map((_, i) => nextUse(list, i + 1) - (i + 1));
  let guests: readonly Guest[] = [];
  for (const [i, block] of LISTS[list].entries()) {
    const use = i + 1;
    const here = guests.find(({ used }) => LISTS[list][used - 1] === block);
    let others = guests.filter((guest) => guest !== here);
    if (here === undefined && others.length === places) {
      const value = (guest: Guest): number => REASONS[rule](guest, list);
      const goes = others.reduce((most, guest) => (value(guest) > value(most) ? guest : most));
      stays[goes.used - 1] = use - goes.used;
      others = others.filter((guest) => guest !== goes);
    }
    guests = [...others, { came: here?.came ?? use, used: use }];
  }
  return stays;
}

/** The uses that read the disk: their block was not in the memory. */
export function readsOf(setting: Setting): readonly number[] {
  const stays = staysOf(setting);
  return LISTS[setting.list].flatMap((_, i) => {
    const last = lastUse(setting.list, i + 1);
    return last > 0 && last + (stays[last - 1] ?? 0) === i + 1 ? [] : [i + 1];
  });
}

export const countOf = (setting: Setting): number => readsOf(setting).length;
