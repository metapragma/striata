/**
 * What it costs an SSD to make room. It can only empty a whole block, so the words of the block that
 * still count must first go to an empty block. Only the pages that are left there are free for new
 * words.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `ssd.ts` has the words
 * and the rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the
 * picture.
 */
import type { Drawing } from "../../math/drawing";
import { bitOfPage, draw, type Moment } from "./math/draw";
import { countingIn, FILM, type Hands, NOTES, ownWords, wordsIn } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { type Bill, type Block, billFor, CHOICES, IN_BLOCK, pagesIn } from "./math/ssd";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type MovesParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** The block that the person wants to empty: its place in `CHOICES`, from 1 on. 0: none. */
  readonly chosen: number;
  /** The words of a block that the person has made old, as one number. */
  readonly old1: number;
  readonly old2: number;
  readonly old4: number;
};

/** The answers to the question about the third block. */
export const ANSWERS = ["2", "3", "4"] as const;
export const RIGHT = billFor(3).pages;

export interface MovesModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The number of pages that the person has said, or null. */
  readonly guess: number | null;
  /** The block that the person wants to empty, or null. */
  readonly chosen: Block | null;
  /** What this costs, or null. */
  readonly bill: Bill | null;
}

function noteFor(bill: Bill | null): readonly string[] {
  if (bill === null) {
    return NOTES.own;
  }
  if (bill.copies === 0) {
    return ["No word of it counts any more.", "It is the best block to empty."];
  }
  return bill.fresh === 0
    ? ["All its words count, so it gives no room.", "Click one of them: then it is old."]
    : ["Block 3 has what the SSD would write.", "Click a word in the frame: it gets old."];
}

/** The last shot is the picture of the person. */
const LAST = FILM.names.length - 1;

export function model(params: MovesParams): MovesModel {
  const { shot, says, chosen: choice, old1, old2, old4 } = params;
  const masks = { 1: old1, 2: old2, 4: old4 };
  const chosen = CHOICES[choice - 1] ?? null;
  const old = CHOICES.flatMap((block) =>
    pagesIn(block).filter((page) => Math.floor(masks[block] / bitOfPage(page)) % 2 === 1),
  );
  const hands: Hands = { chosen, old };
  const bill = chosen === null ? null : billFor(countingIn(chosen, old).length);
  const picture = FILM.at(shot);
  const moment: Moment =
    shot === LAST
      ? { shot: picture, words: ownWords(hands), own: { hands, bill }, note: noteFor(bill) }
      : { shot: picture, words: wordsIn(picture), own: null, note: null };
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, moment);
    },
    get tall() {
      return draw(TALL, moment);
    },
    guess: says > 0 ? Number(ANSWERS[says - 1]) : null,
    chosen,
    bill,
  };
}

/** The largest number for the words of one block. */
export const ALL_OLD = 2 ** IN_BLOCK - 1;
