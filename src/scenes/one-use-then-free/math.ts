/**
 * A box in memory can go after its last use. A running program does not know its later lines, so it does
 * not know which use is the last one. If each name has exactly one use, the only use is the last use.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `program.ts` has the
 * programs and the rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the
 * picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, draw } from "./math/draw";
import { FILM, LAST, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { ownProgram, SIDES, type Slots, usesOf } from "./math/program";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";
export { ANSWERS, shotOf };

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type FreeParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: a place in `ANSWERS`, from 1 on. 0: none. */
  readonly guess: number;
  /** The lines of the last step. 1: the line is in the program. */
  readonly line3: number;
  readonly line4: number;
  readonly line5: number;
  readonly line6: number;
};

export interface FreeModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly said: (typeof ANSWERS)[number] | null;
  /** The last step: the names of the program, each with the number of its uses. */
  readonly own: readonly { readonly name: string; readonly uses: number }[];
}

export function model({ shot, guess, line3, line4, line5, line6 }: FreeParams): FreeModel {
  const slots: Slots = [line3 > 0, line4 > 0, line5 > 0, line6 > 0];
  const picture = FILM.at(shot);
  const isFree = shot === LAST;
  const program = ownProgram(slots);
  const uses = usesOf(program);
  return {
    // A picture is made only when the page needs it.
    get drawing() {
      return draw(WIDE, picture, slots, isFree);
    },
    get tall() {
      return draw(TALL, picture, slots, isFree);
    },
    said: ANSWERS[guess - 1] ?? null,
    own: SIDES.map((side) => ({ name: program.names[side], uses: uses[side] })),
  };
}
