/**
 * How the output of a program gets into a file. The shell makes a copy of itself. The copy moves
 * its own line to the file, and then it becomes the other program. The line stays, so the program
 * writes to its plug 1 as always.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `plugs.ts` has the
 * rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, draw } from "./math/draw";
import { FILM, FIRST, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { BOXES, type Box, type End, endsOf, type Moves } from "./math/plugs";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type PlugParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first of `ANSWERS`. 0: none. */
  readonly mover: number;
  /** The last step. 1: this box moves its line. The shell does it before it makes the copies. */
  readonly shell: number;
  readonly hello: number;
  readonly bye: number;
};

export interface PlugModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The answer of the person. Null: none. */
  readonly mover: (typeof ANSWERS)[number] | null;
  /** The last step, after a click: where the lines lead, and so where the words are. */
  readonly tried: Readonly<Record<Box, End>> | null;
}

export function model({ shot, mover, shell, hello, bye }: PlugParams): PlugModel {
  const moves: Moves = { shell: shell === 1, hello: hello === 1, bye: bye === 1 };
  const isTried = BOXES.some((box) => moves[box] !== FIRST[box]);
  const last = isTried ? tried(moves) : null;
  const now = last === null ? FILM.at(shot) : { before: last, after: last, k: 0 };
  return {
    drawing: draw(WIDE, now, moves),
    tall: draw(TALL, now, moves),
    mover: ANSWERS[mover - 1] ?? null,
    tried: isTried ? endsOf(moves) : null,
  };
}
