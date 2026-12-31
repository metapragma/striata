/**
 * If the type of a result depends on the input, each input has its own column of allowed values. A
 * function picks one value in each column. A pair is one value together with the name of its column.
 * So the count of the functions is the sizes of the columns times each other, and the count of the
 * pairs is their sum.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `columns.ts` has the
 * columns and the picks, `film.ts` the shots, `form.ts` the sizes of the two forms, and `draw.ts`
 * the picture.
 */
import type { Drawing } from "../../math/drawing";
import { functionsOf, type Kind, kindOf, type Picks, SETTINGS } from "./math/columns";
import { draw, type Moment } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type ColumnsParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: how many pairs? 1: 5, 2: 7, 3: 12. 0: no answer. */
  readonly guess: number;
  /** The pick of the person in each column: 1 is the first value. 0: nothing is picked. */
  readonly wifi: number;
  readonly size: number;
  readonly sound: number;
};

export interface ColumnsModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number | null;
  /** What the picks of the person are. */
  readonly kind: Kind;
  /** The names and the values of the picks, and the names without a pick. */
  readonly picked: readonly { readonly name: string; readonly value: string }[];
  readonly missing: readonly string[];
  /** How many functions have the picks of the person. */
  readonly fits: number;
}

export const GUESSES = [5, 7, 12] as const;

export const shotOf = FILM.numberOf;

export function model(params: ColumnsParams): ColumnsModel {
  const own: Picks = [params.wifi, params.size, params.sound].map((pick) =>
    pick === 0 ? null : pick - 1,
  );
  const moment: Moment = { shot: FILM.at(params.shot), own };
  const each = SETTINGS.map(({ name, values }, i) => ({ name, value: values[own[i] ?? -1] }));
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: GUESSES[params.guess - 1] ?? null,
    kind: kindOf(own),
    picked: each.flatMap(({ name, value }) => (value === undefined ? [] : [{ name, value }])),
    fits: functionsOf(SETTINGS).filter((picks) =>
      own.every((pick, i) => pick === null || pick === picks[i]),
    ).length,
    missing: each.flatMap(({ name, value }) => (value === undefined ? [name] : [])),
  };
}
