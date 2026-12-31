/**
 * A small SSD: four blocks with four pages each, and one block is empty. A page can only take a word
 * while it is empty, and only a whole block can be emptied. So the words of a block that still count
 * go to the empty block first. In one address, only the newest word counts.
 */
import { unit, within } from "../../../math/motion";

export const IN_BLOCK = 4;
export const BLOCKS = [1, 2, 3, 4] as const;
export type Block = (typeof BLOCKS)[number];
const numbers = (count: number): readonly number[] =>
  Array.from({ length: count }, (_, i) => i + 1);
/** The numbers of all pages, from 1. */
export const ALL_PAGES = numbers(IN_BLOCK * BLOCKS.length);
export const blockOf = (page: number): Block =>
  BLOCKS[Math.floor((page - 1) / IN_BLOCK)] ?? BLOCKS[0];
export const pagesIn = (block: Block): readonly number[] =>
  ALL_PAGES.filter((page) => blockOf(page) === block);

/** A word that was written to a page. */
export interface Word {
  readonly address: string;
  readonly word: string;
  readonly page: number;
  /** The page of the word that this one copies, or null: the program has written it. */
  readonly from: number | null;
}
type Erase = { readonly erase: Block };
export type Event = Word | Erase;
export const isErase = (event: Event): event is Erase => "erase" in event;

const FIRST_WORDS = [
  ...["A pen", "B cup", "C hat", "D key"],
  ...["E pot", "F net", "G bag", "C cap"],
  ...["A ink", "E jar", "H fan", "I rug"],
] as const;
const wordFrom = (text: string, page: number, from: number | null = null): Word => {
  const [address = "", word = ""] = text.split(" ");
  return { address, word, page, from };
};
/** The words that are there at the start, in the order in which they were written. */
export const START: readonly Word[] = FIRST_WORDS.map((text, i) => wordFrom(text, i + 1));

/** The events of the story. In each cleaning, the copies come first, then the block is emptied, and then the new words come. */
export const FIRST_CLEANING: readonly Event[] = [
  wordFrom("B cup", 13, 2),
  wordFrom("D key", 14, 4),
  { erase: 1 },
  wordFrom("H saw", 15),
  wordFrom("F pan", 16),
];
export const SECOND_CLEANING: readonly Event[] = [
  wordFrom("A ink", 1, 9),
  wordFrom("E jar", 2, 10),
  wordFrom("I rug", 3, 12),
  { erase: 3 },
  wordFrom("G pin", 4),
];
export const EVENTS: readonly Event[] = [...FIRST_CLEANING, ...SECOND_CLEANING];
/** All words in the order in which they are written, and the number of the event. The first words have none. */
export const WRITTEN: readonly { readonly word: Word; readonly event: number | null }[] = [
  ...START.map((word) => ({ word, event: null })),
  ...EVENTS.flatMap((event, i) => (isErase(event) ? [] : [{ word: event, event: i }])),
];
/** The words that the program writes in the story. */
export const NEW_WORDS = WRITTEN.filter(({ word, event }) => event !== null && word.from === null);

/** A word at a moment of the story. */
export interface Seen {
  readonly word: Word;
  /** 0: it is not written yet. 1: it is in its page. */
  readonly way: number;
  /** 1: it is the newest word of its address, so it counts. */
  readonly counts: number;
  /** 0: its block was emptied. */
  readonly there: number;
}

/** A word gets old when the newer one arrives in its page. */
const ARRIVES = 0.85;

/** All words after `done` events. Between two whole numbers, one event is on its way. */
export function seenAfter(done: number): readonly Seen[] {
  const wayOf = (event: number | null): number => (event === null ? 1 : unit(done - event));
  return WRITTEN.map(({ word, event }, i) => {
    const newer = WRITTEN.slice(i + 1).find((other) => other.word.address === word.address);
    const erased = EVENTS.findIndex(
      (one, n) => isErase(one) && one.erase === blockOf(word.page) && n > (event ?? -1),
    );
    return {
      word,
      way: wayOf(event),
      counts: newer === undefined ? 1 : 1 - within(wayOf(newer.event), ARRIVES, 1),
      there: erased < 0 ? 1 : 1 - wayOf(erased),
    };
  });
}

/** What an SSD writes to fill one empty block, if it empties a block in which so many words count. */
export interface Bill {
  readonly copies: number;
  /** The pages that are left for new words. */
  readonly fresh: number;
  /** All pages that were written. */
  readonly pages: number;
}
export const billFor = (copies: number): Bill => ({
  copies,
  fresh: IN_BLOCK - copies,
  pages: IN_BLOCK,
});

/** So many new words fill whole blocks in each of the four cases. */
export const MANY = 12;
/** The four cases, from the block with the most words that count to the block with none. */
export const CASES = [3, 2, 1, 0] as const;
/** What many new words cost if each emptied block has so many words that count. */
export function manyFor(copies: number): { readonly blocks: number; readonly pages: number } {
  const blocks = MANY / billFor(copies).fresh;
  return { blocks, pages: blocks * IN_BLOCK };
}

/** The words at the end of the story. */
export const END = seenAfter(EVENTS.length).filter(({ there, way }) => there === 1 && way === 1);
/** The block that is empty then, and the blocks that a person can choose. */
export const EMPTY = 3;
export const CHOICES = [1, 2, 4] as const;
export type Choice = (typeof CHOICES)[number];
export const isChoice = (block: Block): block is Choice => block !== EMPTY;
/** The pages of the words that still count then. */
export const COUNTING = END.flatMap(({ word, counts }) => (counts === 1 ? [word.page] : []));
