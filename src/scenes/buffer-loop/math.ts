/**
 * A buffer holds some blocks of a file. When a new block needs a place, a rule chooses the block
 * that must go. LRU takes the block that was used longest ago. In a loop, this is the block in the
 * memory that is needed soonest, so no use finds its block until the whole loop has a place.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `buffer.ts` has the
 * lists, the rules and the stays of the blocks, `film.ts` the shots, `form.ts` the places of the two
 * forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { countOf, LIST_IDS, RULES, type Rule, type Setting } from "./math/buffer";
import { draw, type Moment } from "./math/draw";
import { COUNTED, FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type BufferParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: how many uses read the disk. 0: none. */
  readonly guess: number;
  /** The list and the rule of the person: their places in `LIST_IDS` and in `RULES`. */
  readonly list: number;
  readonly rule: number;
  /** For how many blocks the memory of the person has a place. */
  readonly places: number;
};

export interface BufferModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number | null;
  /** The reads of the loop with LRU, for as many places as the memory of the film has now. */
  readonly now: { readonly places: number; readonly reads: number };
  /** The reads of the loop with 5 places. */
  readonly lru: number;
  readonly mru: number;
  /** The reads of the list with the favourites, with 5 places. */
  readonly loses: number;
  readonly keeps: number;
  readonly own: { readonly rule: Rule; readonly reads: number; readonly best: number };
  /** True: the person has not changed anything. */
  readonly untouched: boolean;
}

/** The list, the rule and the memory before the first click: the last ones of the film. */
export const OWN = {
  list: LIST_IDS.indexOf(COUNTED.keeps.list),
  rule: RULES.indexOf(COUNTED.keeps.rule),
  places: COUNTED.keeps.places,
} as const;

const FIXED = {
  lru: countOf(COUNTED.lru),
  mru: countOf(COUNTED.mru),
  loses: countOf(COUNTED.loses),
  keeps: countOf(COUNTED.keeps),
};

export const shotOf = FILM.numberOf;

export function model(params: BufferParams): BufferModel {
  const shot = FILM.at(params.shot);
  const own: Setting = {
    list: LIST_IDS[params.list] ?? "loop",
    rule: RULES[params.rule] ?? "LRU",
    places: params.places,
  };
  const untouched = (Object.keys(OWN) as (keyof typeof OWN)[]).every(
    (key) => params[key] === OWN[key],
  );
  const moment: Moment = { shot, own, touched: !untouched };
  const places = Math.round(shot.places);
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    ...FIXED,
    guess: params.guess > 0 ? params.guess : null,
    now: { places, reads: countOf({ ...COUNTED.lru, places }) },
    own: { rule: own.rule, reads: countOf(own), best: countOf({ ...own, rule: "best" }) },
    untouched,
  };
}
