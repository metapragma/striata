/**
 * A pointer has its own note: the type of the value in its box. A write through one pointer changes the box
 * and the note of this pointer, so each other note can become false. Only one pointer alone may change the
 * type. If there can be more pointers, the type is fixed.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `memory.ts` has the rules and
 * the programs, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, draw, OWN, ownFalse } from "./math/draw";
import { FILM, LAST, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { VALUES } from "./math/memory";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";
export { ANSWERS, OWN, shotOf };

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type PointerParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: a place in `ANSWERS`, from 1 on. 0: none. */
  readonly guess: number;
  /** The last step: how many pointers there are, which one writes (from 1 on), and which value. */
  readonly pointers: number;
  readonly writer: number;
  readonly value: number;
};

export interface PointerModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly said: (typeof ANSWERS)[number] | null;
  /** The last step: how many notes are false, and if the write changes the type. */
  readonly own: { readonly wrong: number; readonly changes: boolean };
}

export function model({ shot, guess, pointers, writer, value }: PointerParams): PointerModel {
  const own = { pointers, writer, value };
  const picture = FILM.at(shot);
  const isFree = shot === LAST;
  return {
    // A picture is made only when the page needs it.
    get drawing() {
      return draw(WIDE, picture, own, isFree);
    },
    get tall() {
      return draw(TALL, picture, own, isFree);
    },
    said: ANSWERS[guess - 1] ?? null,
    own: { wrong: ownFalse(own), changes: VALUES[value]?.type !== "number" },
  };
}
