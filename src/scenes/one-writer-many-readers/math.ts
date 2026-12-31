/**
 * Each CPU can keep a copy of a small piece of memory. Before one CPU changes its copy, all other
 * copies go away. So one CPU writes and is alone, or many CPUs have a copy and only read.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `copies.ts` has the
 * rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { FIRST, type Moment, run, type Slots, STORY, stepsOf } from "./math/copies";
import { draw } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type CopiesParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly value: number;
  // The steps of the person in the last step of the scene. Without one, the picture has `FIRST`.
} & Slots;

export interface CopiesModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly value: number;
  /** The last step that the person has added. Null before the first click. */
  readonly last: Moment | null;
  /** True: this step is the first one in its row. */
  readonly isNew: boolean;
}

export function model({ shot, value, ...slots }: CopiesParams): CopiesModel {
  const film = FILM.at(shot);
  const clicked = stepsOf(slots);
  const steps = clicked.length === 0 ? FIRST : clicked;
  // In the last step, the picture follows the clicks.
  const isFree = film.free === 1;
  const now = isFree ? { ...film, done: steps.length } : film;
  const shown = isFree ? steps : STORY;
  return {
    drawing: draw(WIDE, now, shown),
    tall: draw(TALL, now, shown),
    value,
    last: run(clicked).at(-1) ?? null,
    isNew: clicked.length === 1,
  };
}
