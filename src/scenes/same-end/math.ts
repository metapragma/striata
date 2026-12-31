/**
 * Terms and the steps that calculate them. Two terms are equal if a way of steps, up and down, leads
 * from one to the other. If each way down stops, and all ways down from a term come to the same end,
 * the end is enough: two terms are equal exactly if their ends are the same.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `terms.ts` has the terms
 * and their steps, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the
 * picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, endOf, type Texts } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { CHOICES } from "./math/terms";
import type { Tone } from "./math/tones";

export { CHOICES, NONE } from "./math/terms";
export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type EndParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: does a way connect the two terms? 1: yes, 2: no. 0: no answer. */
  readonly guess: number;
  /** The numbers of the two terms that the person has chosen. NONE: not yet. */
  readonly one: number;
  readonly two: number;
};

export interface EndModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: "yes" | "no" | null;
  /** The ends of the two terms of the person. */
  readonly ends: Texts;
}

const GUESSES = [null, "yes", "no"] as const;

export const shotOf = FILM.numberOf;

/** Where the two terms of the person end. */
function noteFor({ one, two }: Texts): readonly string[] {
  if (one === null) {
    return [
      "The new rule is gone. The check goes down",
      "from both terms, and compares the two ends.",
    ];
  }
  if (two === null) {
    return [`It ends at ${one}.`];
  }
  return one === two
    ? [`Both end at ${one}.`]
    : [`One ends at ${one},`, `the other one ends at ${two}.`];
}

export function model(params: EndParams): EndModel {
  const shot = FILM.at(params.shot);
  const own: Texts = { one: CHOICES[params.one] ?? null, two: CHOICES[params.two] ?? null };
  const ends: Texts = {
    one: own.one === null ? null : endOf(own.one),
    two: own.two === null ? null : endOf(own.two),
  };
  const note = noteFor(ends);
  return {
    drawing: draw(WIDE, shot, own, note),
    tall: draw(TALL, shot, own, note),
    guess: GUESSES[params.guess] ?? null,
    ends,
  };
}
