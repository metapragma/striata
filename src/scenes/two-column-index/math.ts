/**
 * An index on two columns has its rows in one line: first in the order of one column, and for equal
 * values in the order of the other one. A question is fast if its rows are one piece of this line:
 * one jump, and then the search reads on. With one value of the first column, the rows are always
 * one piece. With a range of the first column, there can be one piece for each of its values.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `grid.ts` has the
 * table, the two orders and the pieces, `film.ts` the shots, `form.ts` the places of the two forms,
 * and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { rangeOf } from "../../math/range";
import { draw, type Moment } from "./math/draw";
import { ASKED, FILM, groupRowsOf, piecesFor } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { COLUMNS, indexOn, piecesOf, rowsFor } from "./math/grid";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type PairParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: how many pieces. 0: none. */
  readonly guess: number;
  /** The first column of the index: its place in `COLUMNS`. */
  readonly first: number;
  /** The question of the person, as the places of the values, from 1. */
  readonly dayFrom: number;
  readonly dayTo: number;
  readonly hourFrom: number;
  readonly hourTo: number;
};

export interface PairModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number | null;
  /** The pieces of the questions of the film, in the index on the day and then the hour. */
  readonly one: number;
  readonly whole: number;
  readonly each: number;
  readonly both: number;
  /** All rows of the days that the question with two ranges asks for. */
  readonly all: number;
  /** The same questions in the index on the hour and then the day. */
  readonly turned: { readonly one: number; readonly each: number; readonly both: number };
  readonly own: { readonly pieces: number; readonly rows: number };
  /** True: the person has not changed the question or the index. */
  readonly untouched: boolean;
}

/** The question and the index of the person before the first click: the last ones of the film. */
export const OWN = {
  first: 1,
  dayFrom: ASKED.both.day.from,
  dayTo: ASKED.both.day.to,
  hourFrom: ASKED.both.hour.from,
  hourTo: ASKED.both.hour.to,
} as const;

const FIXED = {
  one: piecesFor("one", "day"),
  whole: piecesFor("whole", "day"),
  each: piecesFor("each", "day"),
  both: piecesFor("both", "day"),
  all: groupRowsOf("day", ASKED.both),
  turned: {
    one: piecesFor("one", "hour"),
    each: piecesFor("each", "hour"),
    both: piecesFor("both", "hour"),
  },
};

export const shotOf = FILM.numberOf;

export function model(params: PairParams): PairModel {
  const { shot, guess, first, dayFrom, dayTo, hourFrom, hourTo } = params;
  // A link can have the two ends in any order.
  const question = { day: rangeOf(dayFrom, dayTo), hour: rangeOf(hourFrom, hourTo) };
  const moment: Moment = {
    shot: FILM.at(shot),
    own: { first: COLUMNS[first] ?? "day", question },
  };
  const own = { first, dayFrom, dayTo, hourFrom, hourTo };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    ...FIXED,
    guess: guess > 0 ? guess : null,
    own: { pieces: piecesOf(indexOn(moment.own.first), question).length, rows: rowsFor(question) },
    untouched: Object.entries(OWN).every(([key, value]) => own[key as keyof typeof own] === value),
  };
}
