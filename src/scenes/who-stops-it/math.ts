/**
 * One CPU, two programs and the kernel. Only the holder of the CPU can do something, so
 * the kernel cannot stop a program while the program runs. Something must bring it back:
 * a call, an error, or a device that rings. The timer is a device that always rings.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `run.ts`
 * has the rules and who has the CPU at each time, `film.ts` the shots, `form.ts` the
 * places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, lengthOf } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  END,
  longestAway,
  PROGRAMS,
  type Program,
  piecesOf,
  RUN_IDS,
  RUNS,
  rulesOf,
  TIMER,
} from "./math/run";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type StopParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The number of the run in `RUN_IDS`. */
  readonly run: number;
  /** The time in the run, in milliseconds. */
  readonly now: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly who: number;
  /** The last step. 1: the timer is off. */
  readonly off: number;
  /** The last step. 1: this program loops. */
  readonly music: number;
  readonly game: number;
};

export interface StopModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly who: number;
  readonly timer: number;
  /** The last step. */
  readonly own: {
    readonly touched: boolean;
    readonly off: boolean;
    /** How many programs loop. */
    readonly loops: number;
    /** The program that never gives the CPU back. Null: the kernel always comes back. */
    readonly keeps: Program | null;
    /** The longest time without the kernel, in words. */
    readonly away: string;
  };
}

export function model({ shot, run, now, who, off, music, game }: StopParams): StopModel {
  const choice = { off: off === 1, music: music === 1, game: game === 1 };
  const touched = choice.off || choice.music || choice.game;
  const own = rulesOf(choice);
  const moment = {
    shot: FILM.at(shot),
    rules: touched ? own : RUNS[RUN_IDS[run] ?? "calm"],
    now: touched ? END : now,
    choice,
  };
  const long = longestAway(piecesOf(own));
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    who,
    timer: TIMER,
    own: {
      touched,
      off: choice.off,
      loops: PROGRAMS.filter((program) => choice[program]).length,
      keeps: long.holder !== "kernel" && long.to === Number.POSITIVE_INFINITY ? long.holder : null,
      away: lengthOf(long),
    },
  };
}
