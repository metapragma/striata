/**
 * In as A, out as B. A return takes the top note of the pile on which the CPU stands. The kernel calls
 * `switch` for one program, and in this call the CPU goes to the pile of another one. So the return
 * goes on with the other program, after an older call.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `machine.ts` has the
 * rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, draw } from "./math/draw";
import { FILM, type Turns, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Program } from "./math/machine";
import type { Tone } from "./math/tones";
import { type Picked, turnsOf } from "./math/turns";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers. The last step has the numbers of `Picked`.
export type SwitchParams = Picked & {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first of `ANSWERS`. 0: none. */
  readonly next: number;
};

export interface SwitchModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The answer of the person. Null: none. */
  readonly said: Program | null;
  /** The last turn of the person, and the step at which its program goes on. Null: none. */
  readonly turn: (Turns & { readonly step: number }) | null;
}

export function model({ shot, next, ...picked }: SwitchParams): SwitchModel {
  const turns = turnsOf(picked);
  const last = turns === null ? null : tried(turns);
  const now = last === null ? FILM.at(shot) : { before: last.shot, after: last.shot, k: 0 };
  return {
    drawing: draw(WIDE, now, turns),
    tall: draw(TALL, now, turns),
    said: ANSWERS[next - 1] ?? null,
    turn: turns === null || last === null ? null : { ...turns, step: last.step },
  };
}
