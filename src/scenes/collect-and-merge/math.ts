/**
 * A log-structured merge tree. New rows collect in memory, in order. When the memory is full, they go
 * to the disk as one sorted run in one piece. A search looks at the runs from the newest one to the
 * oldest one, so from time to time a merge makes one run out of them, and writes the old rows again.
 *
 * In the book, "merge each time" is the basic form of the tree, and the form with many runs is the
 * stepped-merge index. Two points of the scene are true for real systems, but they are not in the book:
 * a search stops at the newest run that has the row, and a log on the disk protects the rows in memory.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `rows.ts` has the
 * rows, the runs, the search and the costs, `look.ts` the lines of the rows, `film.ts` the shots,
 * `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM, OWN, SOUGHT } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  AT_ONCE,
  LOADS,
  runsAfter,
  runsWith,
  searchFor,
  WRITTEN_ONCE,
  writtenBy,
} from "./math/rows";
import type { Tone } from "./math/tones";

export { OWN } from "./math/film";
export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type CollectParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: how many runs a search looks at. 0: none. */
  readonly guess: number;
  /** How many of the oldest runs are merged with the old rows. */
  readonly merged: number;
  /** The number that the person searches. */
  readonly find: number;
};

export interface CollectModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number | null;
  /** The looks for the old row before a merge. */
  readonly looks: number;
  /** The rows that the merge of all runs writes, and all rows that are written if each load is merged at once. */
  readonly again: number;
  readonly atOnce: number;
  readonly own: { readonly looks: number; readonly written: number };
  /** True: the person has not changed anything. */
  readonly untouched: boolean;
}

export const shotOf = FILM.numberOf;

export function model(params: CollectParams): CollectModel {
  const { merged, find } = params;
  const untouched = merged === OWN.merged && find === OWN.find;
  const moment: Moment = { shot: FILM.at(params.shot), own: { merged, find }, touched: !untouched };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: params.guess > 0 ? params.guess : null,
    looks: searchFor(runsAfter(LOADS.length), SOUGHT.far).looks.length,
    again: writtenBy(LOADS.length),
    atOnce: AT_ONCE.reduce((a, b) => a + b, 0),
    own: {
      looks: searchFor(runsWith(merged), find).looks.length,
      written: WRITTEN_ONCE + writtenBy(merged),
    },
    untouched,
  };
}
