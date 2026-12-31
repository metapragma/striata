/** The shots of the scene, in order. */
import { filmWith, forAll, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, smoother, within } from "../../../math/motion";
import { ADDRESSES, type Address, AGAIN, START as FIRST, NEW_PAGE, STORY } from "./log";

/** The short texts. In the tall form, each of them can have two lines. */
export const NOTES = {
  ssd: ["An SSD is a disk of flash chips,", "without a part that moves."],
  address: ["Each word has an address", "for the program: A, B, C or D."],
  block: ["Here, a block has 4 pages.", "A real one has hundreds."],
  where: ["This is the memory of the SSD,", "not of the computer."],
  erase: ["To empty a block", "is to erase it."],
  read: ["The SSD must also read", "the four pages first."],
  real: ["With 256 pages in a block,", "one word needs 256 writes."],
  stays: ["It stays there until", "the whole block is emptied."],
  layer: ["The part of the SSD that does this:", "the flash translation layer."],
  click: ["Where is the newest C after that?", "Click a page."],
  three: ["The three words are", "dog, fox and owl."],
  order: ["So writes to addresses in any order", "can be as fast as writes in order."],
  gone: ["Now nothing says", "which words are the newest."],
  small: ["The small letter with each word", "is its address."],
  last: ["The pages were filled in order.", "So the last A, B, C or D is the newest."],
  saved: ["Some SSDs also save the map,", "so they need not read all pages."],
  own: ["It gets a new word.", "This is a new start: 8 empty pages."],
  full: ["To make room, it must empty a block.", "The newest words in it must move first."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** The number of the writes to a new page. Between two numbers, the last word is on its way. */
  readonly written: number;
  /** The number of the writes that the map knows. */
  readonly mapped: number;
  /** 1: the new word is in front of the old page, and cannot get in. */
  readonly tries: number;
  /** 1: the words of the first block have a copy in the memory. */
  readonly saved: number;
  /** 1: the new word has replaced the copy of the old one. */
  readonly joined: number;
  /** 0: no page shows a word, so that other words can come softly. */
  readonly words: number;
  /** 1: the first block is empty. */
  readonly emptied: number;
  /** 1: the copies are back in the first block, one after the other. */
  readonly back: number;
  /** 1: the old page has the new word, in its place. */
  readonly inPlace: number;
  /** 1: a frame around the first block. */
  readonly frame: number;
  readonly memory: number;
  readonly map: number;
  /** For each address, 1: the scene talks about its line. */
  readonly about: Readonly<Record<Address, number>>;
  /** 1: the map is lost, and nobody knows which words are the newest ones. */
  readonly lost: number;
  /** The number of the pages that were read again after that. */
  readonly scanned: number;
  /** 1: the scene talks about the address in each page, and not about its word. */
  readonly letters: number;
  /** 1: the program asks for the address. */
  readonly asks: number;
  /** 1: the newest word of the address has come to the program. It goes away with the question. */
  readonly read: number;
  /** For how many writes to the same address the costs show. */
  readonly times: number;
  readonly placeCost: number;
  readonly newCost: number;
  /** 1: a click on a page answers the question. */
  readonly ask: number;
  /** 1: the person can write each address again. */
  readonly free: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

/** A new word waits at the program. */
const WAITS = 0.25;
const BEFORE = FIRST.length;

const START: Shot = {
  written: BEFORE - 1,
  mapped: BEFORE,
  tries: 0,
  saved: 0,
  joined: 0,
  words: 1,
  emptied: 0,
  back: 0,
  inPlace: 0,
  frame: 0,
  memory: 0,
  map: 0,
  about: lit(ADDRESSES, [AGAIN]),
  lost: 0,
  scanned: 0,
  letters: 0,
  asks: 0,
  read: 0,
  times: 1,
  placeCost: 0,
  newCost: 0,
  ask: 0,
  free: 0,
  notes: lit(NOTE_IDS, ["ssd"]),
};
const note = (shown: NoteId) => ({ notes: lit(NOTE_IDS, [shown]) });
const NO_NOTE = { notes: lit(NOTE_IDS, []) };
const ALL = forAll(ADDRESSES, () => 1);

/** A new try starts with the first block as it was. Nothing runs back: these parts are there at once. */
const AT_ONCE = ["written", "mapped", "saved", "joined", "emptied", "back"] as const;

/** The writes of the person start after the first four words. */
const FRESH = { written: BEFORE, mapped: BEFORE };

const SHOTS = shotsFrom(START, NO_NOTE, [
  ["pages", note("ssd")],
  ["comes", { written: BEFORE - 1 + WAITS, ...note("address") }],
  ["empty takes", { written: BEFORE, ...note("address") }],
  ["again", { written: BEFORE + WAITS }],
  ["full", { tries: 1 }],
  ["block", { tries: 0, frame: 1, ...note("block") }],

  ["change", { frame: 0 }],
  ["copies", { memory: 1, saved: 1, ...note("where") }],
  ["joined", { joined: 1, ...note("where") }],
  ["emptied", { frame: 1, emptied: 1, ...note("erase") }],
  ["back", { frame: 0, back: 1, inPlace: 1 }],
  ["price", { placeCost: 1, ...note("read") }],
  ["real price", note("real")],

  ["once more", { ...START, memory: 1, placeCost: 1, written: BEFORE, ...NO_NOTE }],
  ["waits", { written: BEFORE + WAITS }],
  ["new page", { written: BEFORE + 1 }],
  ["old stays", note("stays")],
  ["asks", { asks: 1 }],
  ["map", { map: 1 }],
  ["map moves", { mapped: BEFORE + 1, ...note("layer") }],
  ["cheap", { asks: 0, newCost: 1 }],

  ["ask", { placeCost: 0, newCost: 0, ask: 1, ...note("click") }],
  ["answered", { ask: 0 }],
  ["two more", { written: NEW_PAGE, mapped: NEW_PAGE, times: NEW_PAGE - BEFORE }],
  ["costs", { placeCost: 1, newCost: 1, ...note("three") }],
  ["asks again", { placeCost: 0, newCost: 0, asks: 1 }],
  ["read", { read: 1 }],

  ["others", { asks: 0, about: ALL }],
  ["any order", { written: STORY.length, mapped: STORY.length }],
  ["one row", note("order")],

  ["power", {}],
  ["off", { map: 0, lost: 1, ...note("gone") }],
  ["letters", { letters: 1, mapped: 0, map: 1, ...note("small") }],
  ["order", note("last")],
  ["scan", { mapped: STORY.length, scanned: STORY.length, ...note("last") }],
  ["there again", { lost: 0, letters: 0, ...note("saved") }],

  ["away", { map: 0, times: 0, words: 0 }],
  ["own", { ...FRESH, map: 1, words: 1, free: 1, placeCost: 1, newCost: 1, ...note("own") }],
]);

/** The part of the time of a write after which its word is in the page. */
const ARRIVES = 0.66;

/** The counts of the writes between two shots. Each write has its own soft motion, so the counts go evenly. */
function countsAt(before: Shot, after: Shot, k: number): Partial<Shot> {
  const scanned = mix(before.scanned, after.scanned, k);
  if (after.written <= before.written || after.mapped <= before.mapped) {
    return {
      scanned,
      written: mix(before.written, after.written, k),
      mapped: mix(before.mapped, after.mapped, k),
    };
  }
  // A word arrives in its page first, and then the line of the map goes there.
  const writes = k * (after.written - before.written);
  const done = Math.floor(writes);
  return {
    scanned,
    written: before.written + done + within(writes - done, 0, ARRIVES),
    mapped: before.mapped + done + within(writes - done, ARRIVES, 1),
  };
}

export const FILM = filmWith(
  SHOTS,
  (before, after, k): Shot => ({
    ...mixAll(before, after, smoother(k)),
    ...countsAt(before, after, k),
    ...Object.fromEntries(
      AT_ONCE.filter((part) => k > 0 && after[part] < before[part]).map((part) => [
        part,
        after[part],
      ]),
    ),
  }),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
