/**
 * A plain filter sees one row at a time, but "never" is about all rows of a pilot. One
 * row can prove that a pilot flew a code. No row can prove that a pilot never did.
 * So the query first finds the pilots with such a row, and then it keeps all other
 * pilots. Each pilot did or never did, so each one is in exactly one of these two
 * groups.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `tables.ts` has the data and the queries, `story.ts` what shows at a moment,
 * `places.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Tone } from "./math/draw";
import { TALL, WIDE } from "./math/places";
import { LOST, type NeverParams, storyOf, WRONG } from "./math/story";
import { CODE, FLIES, namesOf, neverFlew, otherCode, PILOTS } from "./math/tables";

export type { Tone } from "./math/draw";
export { lightOf, type NeverParams } from "./math/story";

/** The number of flights that a person can take away. */
export const PICKS = FLIES.length;

const NEVER = neverFlew(FLIES);
const ANSWER = namesOf(NEVER);
/** The possible answers to the question: the usual error, the right names, and the right names without the lost pilot. */
export const GUESSES: readonly string[] = [
  namesOf(otherCode(FLIES)),
  ANSWER,
  namesOf(NEVER.filter((i) => i !== LOST)),
];

export interface NeverModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly code: string;
  readonly pilots: number;
  readonly flights: number;
  /** The names in the answer of the filter, and the right names. */
  readonly filter: string;
  readonly answer: string;
  /** The pilot whom the filter keeps, but who flew the code, and the pilot whom it loses. */
  readonly wrong: string;
  readonly lost: string;
  /** The answer of the person, or null, and if it is right. */
  readonly guess: { readonly names: string; readonly right: boolean } | null;
  /** The picture without one flight, or null: the right names, and the pilot who is new in them. */
  readonly tried: { readonly names: string; readonly more: string | null } | null;
}

const FIXED = {
  code: CODE,
  pilots: PILOTS.length,
  flights: FLIES.length,
  filter: namesOf(otherCode(FLIES)),
  answer: ANSWER,
  wrong: namesOf([WRONG]),
  lost: namesOf([LOST]),
};

export function model(params: NeverParams): NeverModel {
  const story = storyOf(params);
  const guess = GUESSES[params.guess - 1];
  const pick = story.free ? params.pick : 0;
  const now = story.right.pilots;
  const more = now.find((i) => !NEVER.includes(i));
  return {
    ...FIXED,
    drawing: draw(WIDE, story, pick),
    tall: draw(TALL, story, pick),
    guess: guess === undefined ? null : { names: guess, right: guess === ANSWER },
    tried:
      pick === 0
        ? null
        : { names: namesOf(now), more: more === undefined ? null : namesOf([more]) },
  };
}
