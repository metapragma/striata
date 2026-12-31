/**
 * A sort of a table that does not fit in memory. Each load of the memory becomes a sorted run. The
 * smallest row that is left is then always in the first page of a run, so a merge needs only one page
 * of each run in memory, and one more for its output.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `rows.ts` has the
 * table, the runs and the merges, `look.ts` the lines of the rows, `film.ts` the shots, `form.ts`
 * the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM, OWN, PLACES } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { FEWEST, passesOf, readsOf, SIMPLE } from "./math/rows";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SortParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: how many pages can have row 1. 0: none. */
  readonly guess: number;
  /** For how many pages the memory of the person has a place. */
  readonly places: number;
  /** How many rows of the last merge are out. */
  readonly out: number;
};

export interface SortModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number | null;
  /** How many runs the memory of the film makes, and how many pages it reads. */
  readonly runs: number;
  readonly reads: number;
  /** How many pages a memory with one place less reads, and how many the simple way reads. */
  readonly smaller: number;
  readonly simple: number;
  readonly own: { readonly places: number; readonly runs: number; readonly reads: number };
  /** True: the memory and the row are the ones from before the first click. */
  readonly untouched: boolean;
}

export { OWN };

const runsOf = (places: number): number => passesOf(places)[0]?.length ?? 0;

export const shotOf = FILM.numberOf;

export function model(params: SortParams): SortModel {
  const { places, out } = params;
  const untouched = places === OWN.places && out === OWN.out;
  const moment: Moment = { shot: FILM.at(params.shot), own: { places, out }, touched: !untouched };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: params.guess > 0 ? params.guess : null,
    runs: runsOf(PLACES),
    reads: readsOf(PLACES),
    smaller: readsOf(FEWEST),
    simple: SIMPLE,
    own: { places, runs: runsOf(places), reads: readsOf(places) },
    untouched,
  };
}
