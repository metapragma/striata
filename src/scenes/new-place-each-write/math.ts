/**
 * Flash can only write an empty page, and it can only empty a whole block. So a new word for an
 * address goes to the next empty page, and a map says in which page the newest word is.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `log.ts` has the
 * rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { lit } from "../../math/film";
import { draw } from "./math/draw";
import { FILM, NOTE_IDS, type NoteId } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  type Address,
  AGAIN,
  type Log,
  NEW_PAGE,
  OWN_PAGES,
  ownLog,
  PAGES,
  pagesOf,
  START,
  STORY,
} from "./math/log";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

type OwnPage = (typeof OWN_PAGES)[number];

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type FlashParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: the number of a page. 0: none. */
  readonly page: number;
  /** The address that the person writes to each page in the last step. 1 is the first address. 0: none. */
} & Readonly<Record<OwnPage, number>>;

export interface FlashModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The answer of the person, or null. */
  readonly guess: number | null;
  /** The page of the newest word after the three writes, and the page of the write before. */
  readonly page: number;
  readonly before: number;
  /** The last write of the person: its address, its page and the page before. Null: none yet. */
  readonly last: { readonly address: Address; readonly to: number; readonly from: number } | null;
  readonly isFull: boolean;
}

function lastOf(log: Log): FlashModel["last"] {
  const address = log.at(-1);
  if (address === undefined || log.length === START.length) {
    return null;
  }
  const [from = 0, to = 0] = pagesOf(log, address).slice(-2);
  return { address, from, to };
}

export function model({ shot, page, ...own }: FlashParams): FlashModel {
  const picture = FILM.at(shot);
  const log = ownLog(OWN_PAGES.map((key) => own[key]));
  const writes = log.length - START.length;
  const says: readonly NoteId[] = writes === 0 ? ["own"] : log.length === PAGES ? ["full"] : [];
  const moment =
    picture.free === 1
      ? {
          shot: {
            ...picture,
            written: log.length,
            mapped: log.length,
            times: writes,
            notes: lit(NOTE_IDS, says),
          },
          log,
        }
      : { shot: picture, log: STORY };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: page === 0 ? null : page,
    page: NEW_PAGE,
    before: pagesOf(STORY, AGAIN).at(-2) ?? 0,
    last: lastOf(log),
    isFull: log.length === PAGES,
  };
}
