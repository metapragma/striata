/** The shots of the scene, in order, and the words of the SSD at each moment. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { mix, smooth, within } from "../../../math/motion";
import {
  BLOCKS,
  type Block,
  billFor,
  blockOf,
  CASES,
  EMPTY,
  END,
  EVENTS,
  FIRST_CLEANING,
  IN_BLOCK,
  NEW_WORDS,
  pagesIn,
  type Seen,
  seenAfter,
} from "./ssd";

/** The short texts. In the tall form, each of them has two lines. */
export const NOTES = {
  address: ["The letter is the address of a word.", "In one address, only the newest counts."],
  newer: ["Each has a newer word at its address:", "ink for pen, cap for hat, jar for pot."],
  erase: ["An SSD cannot write over a page.", "It can only empty a whole block."],
  keep: ["New words must not use up block 4:", "it is needed to empty another block."],
  newest: ["cup and key are still the newest words", "at B and D."],
  replaced: ["saw goes to H, and pan goes to F.", "So fan and net are old now."],
  both: ["The program asked for 2 pages.", "The SSD also wrote the 2 copies."],
  dearer: ["Block 2 would be cheaper to empty.", "Block 3 shows how the price grows."],
  takes: ["Block 1 is the empty one now.", "So the copies go there."],
  doubles: ["2 of 4 still count: 2 writes for a new", "word. 3 of 4 still count: 4 writes."],
  many: ["Each new block is filled like this one:", "3 copies and 1 new word."],
  saves: ["From 3 to 2 that count: half the writes.", "From 1 to 0: only a quarter less."],
  name: ["Write amplification: the pages written", "for each page the program asked for."],
  part: ["Here, ¾ of the emptied block counts. So", "only 1 − ¾ is new: 1 / (1 − ¾) = 4."],
  waited: ["pan and pin came to F and G.", "So net and bag are old."],
  spare: ["An SSD has spare pages, like block 3.", "With more of them, it can wait longer."],
  wear: ["Their block would never be emptied,", "and the other blocks would wear out."],
  often: ["Each block can be emptied only so often.", "So all blocks must take their turn."],
  own: ["Choose a block. Or click a word: it gets", "old, as if a newer word came."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The sentences about the pages that were written: one after each cleaning, and one with a question. */
export const BILLS = {
  first: billFor(2),
  asked: null,
  second: billFor(3),
} as const;
export type BillId = keyof typeof BILLS;
export const BILL_IDS = Object.keys(BILLS) as readonly BillId[];

type OfBlocks = Readonly<Record<Block, number>>;

export interface Shot {
  /** The number of the events that are done. Between two numbers, one event is on its way. */
  readonly done: number;
  /** 0: nobody has said yet which words are old. */
  readonly aged: number;
  /** The number of the new words that have come from the program. */
  readonly asked: number;
  /** 1: a frame around the block that the scene talks about. */
  readonly frames: OfBlocks;
  /** 1: the copies in this block are words like all others now. */
  readonly settled: OfBlocks;
  readonly bills: Readonly<Record<BillId, number>>;
  /** 0: the SSD. 1: the rows for twelve new words. */
  readonly rows: number;
  /** The number of the rows that are there. */
  readonly cases: number;
  /** 1: beside each row, how much shorter it is than the row before. */
  readonly saves: number;
  /** 1: the names of the blocks are buttons. */
  readonly buttons: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const START: Shot = {
  done: 0,
  aged: 0,
  asked: 0,
  frames: lit(BLOCKS, []),
  settled: lit(BLOCKS, []),
  bills: lit(BILL_IDS, []),
  rows: 0,
  cases: 0,
  saves: 0,
  buttons: 0,
  notes: lit(NOTE_IDS, []),
};
const ONCE: Partial<Shot> = { frames: START.frames, bills: START.bills, notes: START.notes };
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const frame = (block: Block) => ({ frames: lit(BLOCKS, [block]) });
const bill = (id: BillId) => ({ bills: lit(BILL_IDS, [id]) });
/** The first copies of the story, without the new words after them. */
const COPIED = 2;
const EMPTIED = 3;

const SHOTS = shotsFrom<Shot>(START, ONCE, [
  ["full", note("address")],
  ["old", { aged: 1, ...note("newer") }],
  ["one empty", { ...frame(4), ...note("erase") }],

  ["two new", { asked: 2, ...note("keep") }],
  ["count", { ...frame(1), ...note("newest") }],
  ["copied", { ...frame(1), done: COPIED }],
  ["emptied", { ...frame(1), done: EMPTIED }],
  ["new words", { done: FIRST_CLEANING.length, ...note("replaced") }],
  ["price", { ...bill("first"), ...note("both") }],

  ["three", { ...frame(3), settled: lit(BLOCKS, [4]), ...note("dearer") }],
  ["ask", { ...frame(3), asked: NEW_WORDS.length, ...bill("asked"), ...note("takes") }],
  ["moved", { done: EVENTS.length }],
  ["four", bill("second")],
  ["doubles", { ...bill("second"), ...note("doubles") }],

  ["twelve", { rows: 1, ...note("many") }],
  ["48", { cases: 1, ...note("many") }],
  ["24", { cases: 2 }],
  ["16", { cases: 3 }],
  ["12", { cases: 4 }],
  ["saves", { saves: 1, ...note("saves") }],
  ["name", note("name")],
  ["part", note("part")],

  ["waited", { rows: 0, settled: lit(BLOCKS, BLOCKS), ...frame(2), ...note("waited") }],
  ["cheaper", { ...frame(2), ...note("spare") }],
  ["never", { ...frame(4), ...note("wear") }],
  ["turns", { ...frame(4), ...note("often") }],

  ["own", { buttons: 1, ...note("own") }],
]);

export const FILM = filmOf(SHOTS);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** A word in the picture: in its page, or on its way to it. */
export interface Shown {
  readonly key: string;
  readonly address: string;
  readonly word: string;
  readonly page: number;
  /** It comes from this page, or from this place for new words. Null: it was there from the start. */
  readonly from: { readonly page: number } | { readonly waits: number } | null;
  readonly way: number;
  /** 1: it still counts. */
  readonly light: number;
  readonly strength: number;
  /** 1: it has the color of a copy. */
  readonly copy: number;
  /** The short word at its page, and how well it shows. */
  readonly says: "copy" | "new";
  readonly named: number;
}

/** Each new word has its place in front of the SSD. The third one takes the place of the first one. */
const waitsAt = (n: number): number => n % 2;

/** The words of the SSD in a shot. */
export function wordsIn({ done, aged, asked, settled }: Shot): readonly Shown[] {
  return seenAfter(done).flatMap(({ word, way, counts, there }: Seen): Shown[] => {
    const nth = NEW_WORDS.findIndex(({ word: one }) => one === word);
    const isFirst = word.from === null && nth < 0;
    const came = nth < 0 ? 1 : smooth(within(asked, nth, nth + 1));
    // A copy comes softly, on the word that it copies.
    const strength = there * came * (word.from === null ? 1 : smooth(within(way, 0, 0.1)));
    if (strength === 0) {
      return [];
    }
    const fresh = 1 - settled[blockOf(word.page)];
    return [
      {
        key: `${word.word} ${word.page}`,
        address: word.address,
        word: word.word,
        page: word.page,
        from: isFirst ? null : word.from === null ? { waits: waitsAt(nth) } : { page: word.from },
        way,
        // At the start, nobody has said yet which words are old.
        light: mix(1, counts, aged),
        strength,
        copy: word.from === null ? 0 : fresh * within(way, 0, 0.12),
        says: word.from === null ? "new" : "copy",
        named: isFirst ? 0 : fresh * within(way, 0.85, 1),
      },
    ];
  });
}

/** What the person has set at the end: the block to empty, or null, and the pages of the words that are old now. */
export interface Hands {
  readonly chosen: Block | null;
  readonly old: readonly number[];
}

/** The words of a block that still count. */
export const countingIn = (block: Block, old: readonly number[]): readonly Seen[] =>
  END.filter(
    ({ word, counts }) => counts === 1 && blockOf(word.page) === block && !old.includes(word.page),
  );

/** The words at the end, and what the SSD would write to its empty block for the block that the person has chosen. */
export function ownWords({ chosen, old }: Hands): readonly Shown[] {
  const words = END.map(
    ({ word, counts }): Shown => ({
      key: `${word.word} ${word.page}`,
      address: word.address,
      word: word.word,
      page: word.page,
      from: null,
      way: 1,
      light: old.includes(word.page) ? 0 : counts,
      strength: 1,
      copy: 0,
      says: "new",
      named: 0,
    }),
  );
  if (chosen === null) {
    return words;
  }
  const copies = countingIn(chosen, old).map(({ word }) => word);
  const plan = pagesIn(EMPTY).map((page, i): Shown => {
    const copy = copies[i];
    return {
      key: `plan ${page}`,
      address: copy?.address ?? "",
      word: copy?.word ?? "new",
      page,
      from: null,
      way: 1,
      light: 1,
      strength: 1,
      copy: copy === undefined ? 0 : 1,
      says: copy === undefined ? "new" : "copy",
      // A new word has the word "new" on it already.
      named: copy === undefined ? 0 : 1,
    };
  });
  return [...words, ...plan];
}

/** The pages of the rows: the number of the case, and the number of the page in the row. */
export const isCopy = (row: number, page: number): boolean =>
  (page - 1) % IN_BLOCK < (CASES[row] ?? 0);
