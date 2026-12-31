/**
 * A stored result moves work from the read to the write. Each line from a writer to a reader has work in one
 * of two ways: each read fetches the post, or each post goes to a copy.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `feed.ts` has the persons, the
 * lines and the trips, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { countOf, FEWEST, tripsWith } from "./math/feed";
import { COPIES, FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type FeedParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** The copies of the person, as one number: a power of 2 for each line with a copy. */
  readonly copies: number;
};

/** The answers to the question about one copy. */
export const ANSWERS = ["yes", "no"] as const;
/** The copies before the first click: the last picture of the film. */
export const START = COPIES;

export interface FeedModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly says: number | null;
  /** The sentence about the choice of the person has these parts. */
  readonly untouched: boolean;
  readonly trips: number;
  readonly stored: number;
  readonly isBest: boolean;
}

export const shotOf = FILM.numberOf;

export function model({ shot, says, copies }: FeedParams): FeedModel {
  const film = FILM.at(shot);
  const trips = tripsWith(copies);
  const isBest = trips === FEWEST;
  const untouched = copies === START;
  const note = isBest
    ? "Each line takes the smaller: its posts or its reads."
    : untouched
      ? "Click a square at a reader: a copy, or no copy."
      : "For each line, compare the posts and the reads.";
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, film, copies, START, note);
    },
    get tall() {
      return draw(TALL, film, copies, START, note);
    },
    says: says > 0 ? says : null,
    untouched,
    trips,
    stored: countOf(copies),
    isBest,
  };
}
