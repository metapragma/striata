/**
 * Trainees and teachers with lines between them. A line is two ids. If each trainee has at most one line, the
 * id of the teacher fits into one new column of the trainees. At the teachers it does not fit, because one
 * cell would need three ids. If a trainee can have two teachers, too, each line stays a row of its own table.
 * At the end, the person draws the lines.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `teach.ts` has the people and the
 * rule, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { FILM, type Own, ownShot, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { fitsAt, linesIn, maskOf, START } from "./math/teach";
import type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type TeachParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** Where is one new column enough? 1: trainee, 2: teacher. 0: no answer yet. */
  readonly side: number;
  /** The last step: the lines as one number, and the trainee who gets a line or loses one. */
  readonly lines: number;
  readonly who: number;
};

/** The names for the captions. */
export interface TeachModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly side: "trainee" | "teacher" | null;
  /** What the person has now. */
  readonly own: {
    /** True: the lines are the ones of the film. */
    readonly isStart: boolean;
    readonly count: number;
    /** Where a column is enough. */
    readonly fits: { readonly trainees: boolean; readonly teachers: boolean };
  };
}

const LAST = shotOf("own");
const FIRST_LINES = maskOf(START);

export function model({ shot, side, lines: mask, who: picked }: TeachParams): TeachModel {
  const isLast = shot === LAST;
  const lines = linesIn(mask);
  const own: Own = { lines, who: Math.round(picked) };
  const picture = isLast ? ownShot(own) : FILM.at(shot);
  const click = isLast ? own : null;
  return {
    drawing: draw(WIDE, picture, click),
    tall: draw(TALL, picture, click),
    side: side === 1 ? "trainee" : side === 2 ? "teacher" : null,
    own: {
      isStart: mask === FIRST_LINES,
      count: lines.length,
      fits: { trainees: fitsAt("trainees", lines), teachers: fitsAt("teachers", lines) },
    },
  };
}
