/**
 * The rules of the flash. A page can only take a word while it is empty, and only a whole block can
 * be emptied. So each write goes to the next empty page, and the pages are a list of all writes in
 * their order. The map has the last page of each address in this list.
 */
import { unit, within } from "../../../math/motion";

export const ADDRESSES = ["A", "B", "C", "D"] as const;
export type Address = (typeof ADDRESSES)[number];

/** The address of each write, in order. The first write is in page 1. */
export type Log = readonly Address[];

export const IN_BLOCK = 4;
export const BLOCKS = 3;
export const PAGES = IN_BLOCK * BLOCKS;
const numbers = (count: number): readonly number[] =>
  Array.from({ length: count }, (_, i) => i + 1);
/** The numbers of all pages, from 1. */
export const ALL_PAGES = numbers(PAGES);
/** The pages of the first block. */
export const FIRST_BLOCK = numbers(IN_BLOCK);

/** The parameters for the pages that are empty at the start of the last step. */
export const OWN_PAGES = [
  "page5",
  "page6",
  "page7",
  "page8",
  "page9",
  "page10",
  "page11",
  "page12",
] as const;

/** The word that the write to each page brings. */
const WORDS = [
  ...["sun", "sea", "cat", "ice"],
  ...["dog", "fox", "owl", "fog"],
  ...["sky", "bay", "elk", "ant"],
] as const;
export const wordOf = (page: number): string => WORDS[page - 1] ?? "";

/** The first four writes of each log: one word for each address. */
export const START: Log = ADDRESSES;
/** The address that the program writes again, and its first page. */
export const AGAIN: Address = "C";
export const OLD_PAGE = START.indexOf(AGAIN) + 1;
/** The writes of the story: the same address three times, and then the three others in any order. */
export const STORY: Log = [...START, AGAIN, AGAIN, AGAIN, "D", "A", "B"];
/** The number of the writes to the same address after the start. */
export const TIMES = 3;
/** The page of the newest word after these writes. */
export const NEW_PAGE = START.length + TIMES;

/** The pages with a word for this address, from the oldest to the newest. */
export const pagesOf = (log: Log, address: Address): readonly number[] =>
  log.flatMap((written, i) => (written === address ? [i + 1] : []));

/** The way of a line of the map from one page to the next one. */
export interface Entry {
  readonly from: number;
  readonly to: number;
  /** 0: at `from`. 1: at `to`. */
  readonly k: number;
  /** 1: the map has this address. */
  readonly there: number;
}

/** What the map says for an address after `count` writes. Between two whole numbers, the last write is on its way. */
export function entryOf(log: Log, address: Address, count: number): Entry {
  const known = pagesOf(log, address).filter((page) => count > page - 1);
  const to = known.at(-1);
  if (to === undefined) {
    return { from: 1, to: 1, k: 1, there: 0 };
  }
  const k = unit(count - (to - 1));
  const from = known.at(-2);
  return from === undefined ? { from: to, to, k: 1, there: k } : { from, to, k, there: 1 };
}

/** 1: after `count` writes, this page has the newest word of its address. 0: its word is old. */
export function newestAt(log: Log, page: number, count: number): number {
  const later = log.indexOf(log[page - 1] ?? AGAIN, page) + 1;
  return within(count, page - 1, page) * (later === 0 ? 1 : 1 - within(count, later - 1, later));
}

/** The writes of a person after the start. A page without a write ends the list. */
export function ownLog(choices: readonly number[]): Log {
  const end = choices.findIndex((choice) => ADDRESSES[choice - 1] === undefined);
  const made = end < 0 ? choices : choices.slice(0, end);
  return [...START, ...made.flatMap((choice) => ADDRESSES[choice - 1] ?? [])];
}

/** What some writes cost, if each one goes to a new page, and if each one changes the page in its place. */
export const costsOf = (writes: number) => ({
  new: { pages: writes, blocks: 0 },
  place: { pages: writes * IN_BLOCK, blocks: writes },
});
export type Way = keyof ReturnType<typeof costsOf>;
