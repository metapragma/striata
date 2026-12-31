/**
 * Two types must be equal. If both are functions, their inputs must be equal, and their results too.
 * So one equation goes down to all parts. It ends when nothing is left to join, when two known types
 * that are not the same meet, or when a type becomes a part of itself.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `types.ts` has the
 * types and what follows from the equation, `film.ts` the shots, `form.ts` the sizes of the two
 * forms, `layout.ts` the places of the tiles, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { caseOf } from "./math/layout";
import type { Tone } from "./math/tones";
import { CHOICES, type Result, type Right, resultOf } from "./math/types";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type WeldParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: what is X? 1: int, 2: still not known, 3: a function. 0: no answer. */
  readonly guess: number;
  /** The right type of the person: a place in the list of choices for each of its three places. */
  readonly a: number;
  readonly b: number;
  readonly c: number;
};

export interface WeldModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: "int" | "unknown" | "function" | null;
  /** What follows if the left type and the right type of the person are equal. */
  readonly result: Result;
}

const GUESSES = [null, "int", "unknown", "function"] as const;

export const shotOf = FILM.numberOf;

export function model(params: WeldParams): WeldModel {
  const own: Right = {
    a: CHOICES.a[params.a] ?? "Z",
    b: CHOICES.b[params.b] ?? "Z",
    c: CHOICES.c[params.c] ?? "int",
  };
  const moment: Moment = { shot: FILM.at(params.shot), own };
  const { graph, stages } = caseOf(own);
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: GUESSES[params.guess] ?? null,
    result: resultOf(graph, stages.at(-1) ?? []),
  };
}
