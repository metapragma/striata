/**
 * When the order of two steps of a query does not change its rows. A join tests
 * each pair of rows alone, and a filter that reads one table does the same. So a
 * pair stays if it passes both tests, in each order. A left join also has a place
 * for a pilot without a flight. This place depends on all pairs of the pilot, so a
 * filter on the flights cannot go before it.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `tables.ts` has the data and the queries, `story.ts` what shows at a moment,
 * `places.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Tone } from "./math/draw";
import { TALL, WIDE } from "./math/places";
import { isEqual, LEFT_OUT, type SameParams, storyOf } from "./math/story";
import {
  type Day,
  type Filter,
  type Flight,
  fliesOnFriday,
  fliesWith,
  isOslo,
  PILOTS,
  type Result,
  resultOf,
} from "./math/tables";

export type { Tone } from "./math/draw";
export { lightOf, type SameParams } from "./math/story";

const FLIES = fliesWith(0);
/** The number of flights that a person can move to another day. */
export const CHANGES = FLIES.length;
/** The possible answers to the question of the scene, in words. */
export const GUESSES = ["3", "4", "6"] as const;

/** The days as words in a sentence. */
const LONG = { Mon: "Monday", Tue: "Tuesday", Fri: "Friday" } as const satisfies Record<
  Day,
  string
>;

/** The two orders of a query: the filter last, and the filter first. */
interface Both {
  readonly late: Result;
  readonly early: Result;
}

const bothOf = (filter: Filter, flies: readonly Flight[]): Both => ({
  late: resultOf(filter, "last", flies),
  early: resultOf(filter, "first", flies),
});

export interface SameModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The rows of the join, before any filter. */
  readonly joined: number;
  /** The pilots who pass the filter. */
  readonly pilots: number;
  readonly oslo: Both;
  readonly friday: Both;
  /** The pilot without a flight on a Friday, and the day of the only flight of this pilot. */
  readonly leftOut: string;
  readonly leftOutDay: string;
  /** The answer of the person, or null, and if it is right. */
  readonly guess: { readonly rows: string; readonly right: boolean } | null;
  /** After a change of the person: are both numbers equal, and which pilots have no flight on a Friday? Or null. */
  readonly tried: { readonly equal: boolean; readonly without: string } | null;
}

const FIXED = {
  joined: PILOTS.flatMap((_, i) => [...FLIES.keys()].filter((j) => isEqual(i, j))).length,
  pilots: PILOTS.filter(isOslo).length,
  oslo: bothOf("Oslo", FLIES),
  friday: bothOf("Friday", FLIES),
  leftOut: PILOTS[LEFT_OUT]?.name ?? "",
  leftOutDay: LONG[FLIES.find((_, j) => isEqual(LEFT_OUT, j))?.day ?? "Fri"],
};

/** The pilots without a flight on a Friday are the whole difference between the two orders. */
function triedOf(flies: readonly Flight[]): SameModel["tried"] {
  const { late, early } = bothOf("Friday", flies);
  const without = PILOTS.filter((pilot) => !fliesOnFriday(pilot, flies));
  return {
    equal: late.rows === early.rows,
    without: without.map(({ name }) => name).join(" and "),
  };
}

export function model(params: SameParams): SameModel {
  const story = storyOf(params);
  const guess = GUESSES[params.guess - 1];
  const change = story.free ? params.change : 0;
  return {
    ...FIXED,
    drawing: draw(WIDE, story, change),
    tall: draw(TALL, story, change),
    guess:
      guess === undefined ? null : { rows: guess, right: guess === `${FIXED.friday.early.rows}` },
    tried: change === 0 ? null : triedOf(story.flies),
  };
}
