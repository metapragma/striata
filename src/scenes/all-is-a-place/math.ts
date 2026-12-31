/**
 * A data cube. Each direction gets one more place, "all", and the number there is the sum along this
 * direction. So each total has an address of the same form as each first number.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `cube.ts` has the numbers and
 * their addresses, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { cupsAt, FIRST, NUMBERS, partsOf, placesWith, wordsOf } from "./math/cube";
import { draw } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type CubeParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** The place that the person asks for. -1: none, and the picture of the film stays. */
  readonly place: number;
};

/** The answers to the question about one more cup. */
export const ANSWERS = ["2", "4", "8"] as const;
/** Before the first click. */
export const NONE = -1;

export interface CubeModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly says: number | null;
  readonly untouched: boolean;
  /** The address and the number of the place. */
  readonly address: string;
  readonly cups: number;
}

export const shotOf = FILM.numberOf;

/** The short text below the picture of the person. */
function noteFor(place: number): string {
  const [first, cups, parts] = [FIRST.length, cupsAt(place), partsOf(place).length];
  if (place === NONE) {
    return `Or click one of the first ${first} numbers to see its totals.`;
  }
  return FIRST.includes(place)
    ? `${cups === 1 ? "This cup is" : `These ${cups} cups are`} in ${placesWith(place).length} of the ${NUMBERS.length} numbers.`
    : `This total adds ${parts === first ? "all" : parts} of the first ${first} numbers.`;
}

export function model({ shot, says, place }: CubeParams): CubeModel {
  const film = FILM.at(shot);
  const note = noteFor(place);
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, film, place, note);
    },
    get tall() {
      return draw(TALL, film, place, note);
    },
    says: says > 0 ? says : null,
    untouched: place === NONE,
    address: wordsOf(place),
    cups: cupsAt(place),
  };
}
