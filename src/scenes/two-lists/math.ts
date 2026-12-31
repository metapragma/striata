/**
 * A pilot with two lists: languages and planes. In one table, each language must stand with each plane, so a
 * new plane costs a row for each language. A cut gives each list its own table, and a join gives all rows
 * again. If each pair is a fact of its own, some pairs are not there, and then a join adds false rows. At the end,
 * the person writes the rows.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `pairs.ts` has the rows, the cut
 * and the join, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { FILM, ownShot, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { falseRows, LANGUAGES, LESSONS, maskOf, PLANES, rowsIn } from "./math/pairs";
import type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type ListsParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** Which language goes with the new plane? The place in `GUESSES`, from 1. 0: no answer yet. */
  readonly guess: number;
  /** The last step: the rows as one number. */
  readonly rows: number;
};

/** The answers for the question about the new plane. */
export const GUESSES: readonly string[] = [...LANGUAGES.slice(0, 2), "both"];

/** The names for the captions. */
export interface ListsModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: string | null;
  /** The number of values in the two lists. */
  readonly languages: number;
  readonly planes: number;
  /** The rows that a join adds to the lessons. */
  readonly falseLessons: number;
  /** What the person has now. */
  readonly own: {
    /** True: the rows are the ones of the film. */
    readonly isStart: boolean;
    readonly rows: number;
    /** The rows that a join of the two lists adds. */
    readonly false: number;
  };
}

const LAST = shotOf("own");
const FIRST_ROWS = maskOf(LESSONS);

export function model({ shot, guess, rows: mask }: ListsParams): ListsModel {
  const isLast = shot === LAST;
  const rows = rowsIn(mask);
  const picture = isLast ? ownShot(rows) : FILM.at(shot);
  const own = isLast ? rows : null;
  return {
    drawing: draw(WIDE, picture, own),
    tall: draw(TALL, picture, own),
    guess: GUESSES[Math.round(guess) - 1] ?? null,
    languages: LANGUAGES.length,
    planes: PLANES.length,
    falseLessons: falseRows(LESSONS).length,
    own: { isStart: mask === FIRST_ROWS, rows: rows.length, false: falseRows(rows).length },
  };
}
