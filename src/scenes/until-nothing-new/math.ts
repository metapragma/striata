/**
 * Flights go from city to city, and a person asks for all cities that they can get to from Oslo. Each round
 * looks up the flights of the new cities only, and drops each city that is in the list already. So a ring of
 * flights does not keep the search going: a round that adds nothing is the end. If all copies stay, the ring
 * gives new rows forever. At the end, the person changes the start and the flights.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `reach.ts` has the flights and
 * the search, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { type Answer, type Click, draw } from "./math/draw";
import { FILM, OWN, type Own, ownShot, searchAt, searchOf, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { type City, FLIGHTS, type Search } from "./math/reach";
import type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type ReachParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** Does the search end? 1: no, 2: yes. 0: no answer yet. */
  readonly ends: number;
  /** The last step: the city from which the person starts, a flight that is away, and if copies stay. */
  readonly start: number;
  readonly gone: number;
  readonly keeps: number;
};

/** The cities from which the person can start. */
export const STARTS = ["Oslo", "Lima", "Quito"] as const satisfies readonly City[];

/** The numbers and the names for the captions. */
export interface ReachModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly ends: "no" | "yes" | null;
  /** What the person has now. */
  readonly own: {
    readonly start: City;
    readonly keeps: boolean;
    /** The flight that is away, or `null`. */
    readonly gone: number | null;
    /** The number of rounds, with the last one that adds nothing. `null`: it never ends. */
    readonly rounds: number | null;
    /** The different cities in the list, and how many are missing because a flight is away. */
    readonly cities: number;
    readonly lost: number;
    /** True: the way back to the start is lost, and no other city. */
    readonly noWayBack: boolean;
    /** True: the start itself is in the list, because a flight comes back to it. */
    readonly comesBack: boolean;
  };
}

const LAST = shotOf("own");
const listOf = ({ finds }: Search) => finds.filter(({ stays }) => stays);

/** The number of different cities. The copies do not change it. */
const citiesOf = (own: Own): number => listOf(searchOf({ ...own, keeps: false })).length;
const comesBack = (own: Own): boolean => searchOf(own).finds.some(({ city }) => city === own.start);

function answerOf(search: Search, keeps: boolean): Answer {
  const count = listOf(search).length;
  const [one, many] = keeps ? ["row", "rows"] : ["city", "cities"];
  return search.rounds === null
    ? { number: " ", word: "no end" }
    : { number: `${count}`, word: count === 1 ? one : many };
}

export function model(params: ReachParams): ReachModel {
  const { shot, ends } = params;
  const own: Own = {
    start: STARTS[Math.round(params.start)] ?? OWN.start,
    gone: FLIGHTS[params.gone - 1] === undefined ? null : params.gone - 1,
    keeps: Math.round(params.keeps) === 1,
  };
  const result = searchOf(own);
  const all: Own = { ...own, gone: null };
  const lost = citiesOf(all) - citiesOf(own);
  const isLast = shot === LAST;
  const search = isLast ? result : searchAt(shot);
  const picture = isLast ? ownShot(own) : FILM.at(shot);
  const answer = answerOf(search, isLast && own.keeps);
  const click: Click | null = isLast ? { gone: own.gone } : null;
  return {
    drawing: draw(WIDE, search, picture, answer, click),
    tall: draw(TALL, search, picture, answer, click),
    ends: ends === 1 ? "no" : ends === 2 ? "yes" : null,
    own: {
      start: own.start,
      keeps: own.keeps,
      gone: own.gone,
      rounds: result.rounds,
      cities: citiesOf(own),
      lost,
      noWayBack: lost === 1 && comesBack(all) && !comesBack(own),
      comesBack: comesBack(own),
    },
  };
}
