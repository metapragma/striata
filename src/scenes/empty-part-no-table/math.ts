/**
 * The table of a program has an entry for each page that the program could have, because the place of an
 * entry is the number of its page. If the table is cut into parts, a part without a used page need not
 * be there. A directory says where the other parts are.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `world.ts` has the pages,
 * the frames and the parts of the table. `film.ts` has the shots, `form.ts` the places of the two forms,
 * and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM, LOST, WAYS } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";
import {
  APART,
  CLOCK,
  DIGITS,
  entriesOf,
  type Found,
  nameOf,
  PAGES,
  partOf,
  withPage,
} from "./math/world";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type PartsParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1. 0: none. */
  readonly guess: number;
  /** The page that the person gives to the clock, from 1. 0: none yet. */
  readonly page: number;
};

/** What one more page changes. */
export interface Result {
  /** The two digits of the page, and its part of the table. */
  readonly page: string;
  readonly part: number;
  readonly change: "used" | "same part" | "new part";
  readonly entries: number;
}

export interface PartsModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** How many pages the clock can have, and how many it uses. */
  readonly pages: number;
  readonly used: number;
  readonly parts: number;
  /** How many parts have only empty entries. */
  readonly emptyParts: number;
  /** The entries of the table in parts, for the clock and for the pages far apart. */
  readonly entries: number;
  readonly entriesApart: number;
  readonly pagesApart: number;
  readonly found: Found;
  readonly none: Found;
  /** A page, and the place of its entry if only the full entries stay. */
  readonly lost: { readonly page: string; readonly place: number };
  readonly guess: string | null;
  /** null: the person has not clicked yet. */
  readonly result: Result | null;
}

const FIXED = {
  pages: PAGES,
  used: CLOCK.frames.size,
  parts: DIGITS,
  emptyParts: DIGITS - CLOCK.parts.size,
  entries: entriesOf(CLOCK),
  entriesApart: entriesOf(APART),
  pagesApart: APART.frames.size,
  found: WAYS.found,
  none: WAYS.none,
  lost: { page: nameOf(LOST), place: [...CLOCK.frames.keys()].indexOf(LOST) },
} as const;

/** How many entries does the table need? The last answer is right. */
export const ANSWERS: readonly string[] = [`${FIXED.used}`, "a few more", `${FIXED.pages}`];

export const shotOf = FILM.numberOf;

function resultOf(page: number): Result {
  const part = partOf(page);
  return {
    page: nameOf(page),
    part,
    change: CLOCK.frames.has(page) ? "used" : CLOCK.parts.has(part) ? "same part" : "new part",
    entries: entriesOf(withPage(CLOCK, page)),
  };
}

export function model({ shot, guess, page }: PartsParams): PartsModel {
  const look = FILM.at(shot);
  const own = look.own === 1 && page > 0 ? page - 1 : null;
  const clock = own === null ? CLOCK : withPage(CLOCK, own);
  const moment: Moment = {
    look,
    worlds: [
      { world: clock, share: 1 - look.apart },
      { world: APART, share: look.apart },
    ].filter(({ share }) => share > 0),
    page: own,
  };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    ...FIXED,
    guess: guess > 0 ? (ANSWERS[guess - 1] ?? null) : null,
    result: own === null ? null : resultOf(own),
  };
}
