/**
 * Why a B+-tree needs only a few pages for one key in a million. Each page divides the keys that
 * are left by its number of parts. One sign on a page divides them by 2, and 99 signs by 100. The
 * number of the questions stays the same, but the number of the pages does not.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `tree.ts` has the
 * tree and the way to a key, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture. The time for a page is in `src/math/disk/`.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment, wayOf } from "./math/draw";
import {
  FILM,
  FULL,
  FULL_WAY,
  MILLION,
  MILLION_WAY,
  MOST,
  QUESTIONS,
  SIGNS,
  TENTH,
  timeOf,
  words,
} from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";
import { levelsOf } from "./math/tree";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type WaysParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: how many pages. 0: none. */
  readonly guess: number;
  /** The search of the person: the place in `SIGN_CHOICES` and in `KEY_CHOICES`. */
  readonly signs: number;
  readonly keys: number;
  /** The tenth of all keys that has the key. */
  readonly tenth: number;
};

export interface WaysModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number | null;
  /** The tree of the film: its keys, the signs on a page, and the parts of a page. */
  readonly keys: string;
  readonly signs: number;
  readonly parts: number;
  /** The questions for one key, and the keys that are left after each page. */
  readonly questions: number;
  /** The questions on the first page. */
  readonly on: number;
  readonly left: readonly string[];
  /** The pages for one key, if a page has one sign, and if it has room for 99. */
  readonly each: { readonly pages: number; readonly time: string };
  readonly few: { readonly pages: number; readonly time: string };
  /** The levels above the pages with the keys, and their part of all pages, in percent. */
  readonly upper: { readonly levels: number; readonly percent: number };
  /** The pages for a key in a million, the most keys for this number of pages, in millions, and how many times a million this is. */
  readonly many: {
    readonly pages: number;
    readonly time: string;
    readonly most: string;
    readonly times: number;
  };
  /** The search of the person: the signs on a page, and the pages for its key. */
  readonly own: { readonly signs: number; readonly pages: number };
  /** True: the page and the number of the keys have their first values. */
  readonly sameTree: boolean;
  /** True: the key has also its first place. */
  readonly sameKey: boolean;
}

export const SIGN_CHOICES: readonly number[] = [9, SIGNS, 499];
export const KEY_CHOICES: readonly { readonly name: string; readonly keys: number }[] = [
  { name: "10 thousand", keys: 10_000 },
  { name: "1 million", keys: MILLION },
  { name: "99 million", keys: MOST },
];
/** The search of the person before the first click: the last picture of the film. */
export const OWN = { signs: 1, keys: 2, tenth: TENTH } as const;

const levels = levelsOf(MOST, SIGNS);
const upper = levels.slice(0, -1).reduce((sum, pages) => sum + pages, 0);
const FIXED = {
  keys: words(FULL),
  signs: SIGNS,
  parts: SIGNS + 1,
  questions: QUESTIONS,
  on: FULL_WAY[0]?.questions.length ?? 0,
  left: FULL_WAY.map(({ keys }) => words(keys)),
  each: { pages: QUESTIONS, time: timeOf(QUESTIONS) },
  few: { pages: FULL_WAY.length, time: timeOf(FULL_WAY.length) },
  upper: {
    levels: levels.length - 1,
    percent: Math.round((100 * upper) / (upper + (levels.at(-1) ?? 0))),
  },
  many: {
    pages: MILLION_WAY.length,
    time: timeOf(MILLION_WAY.length),
    most: words(MOST / 1e6),
    times: MOST / MILLION,
  },
};

export const shotOf = FILM.numberOf;

export function model(params: WaysParams): WaysModel {
  const { shot, guess, signs, keys, tenth } = params;
  const moment: Moment = {
    shot: FILM.at(shot),
    own: {
      signs: SIGN_CHOICES[signs] ?? SIGNS,
      keys: KEY_CHOICES[keys]?.keys ?? MILLION,
      tenth,
    },
  };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    ...FIXED,
    guess: guess > 0 ? guess : null,
    own: { signs: moment.own.signs, pages: wayOf(moment.own).length },
    sameTree: signs === OWN.signs && keys === OWN.keys,
    sameKey: tenth === OWN.tenth,
  };
}
