/**
 * Two record types must be equal, and each of them names another field. The rest of each type takes the field
 * that only the other type names. For all fields that nobody names, both types get one new rest.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `program.ts` has the types and
 * the rule, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { type Both, CLOSED, FIRST, fill, type RecordType } from "./math/program";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type GapsParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly guess: number;
  // The choices of the person in the last step. 1: the type names this field, or it has a rest.
  readonly leftCity: number;
  readonly leftRest: number;
  readonly rightId: number;
  readonly rightRest: number;
};

export interface GapsModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number;
  /** True: the person has changed nothing. */
  readonly isFirst: boolean;
  /** The number of rows in which the two types cannot be equal. */
  readonly clashes: number;
  /** Both types have a rest, so one new rest is left. */
  readonly isOpen: boolean;
}

export function model(params: GapsParams): GapsModel {
  const film = FILM.at(params.shot);
  const chosen: Both<RecordType> = {
    left: { ...FIRST.left, city: params.leftCity === 1, rest: params.leftRest === 1 },
    right: { ...FIRST.right, id: params.rightId === 1, rest: params.rightRest === 1 },
  };
  const moment: Moment =
    film.free === 1
      ? { shot: tried(chosen), types: chosen }
      : { shot: film, types: film.none.left > 0 ? CLOSED : FIRST };
  const { clashes, isOpen } = fill(chosen);
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: params.guess,
    isFirst: JSON.stringify(chosen) === JSON.stringify(CLOSED),
    clashes: clashes.length,
    isOpen,
  };
}
