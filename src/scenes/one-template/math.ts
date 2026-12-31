/**
 * A function has a type: what goes in, and what comes out. Many types can fit the same code. A type
 * with holes stands for all types that fill its holes. Each line of the code fills a hole, or makes
 * two holes one. So one type with holes covers all types that fit, or no type fits.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `types.ts` has the
 * types and the lines of the code, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment } from "./math/draw";
import { FILM, momentOf, type Own } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";
import {
  fitsLine,
  LINES,
  type Line,
  PAIRS,
  type Pair,
  type Template,
  templateFor,
} from "./math/types";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type TemplateParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: how many types fit both lines? 1: none, 2: one, 3: endlessly many. 0: no answer. */
  readonly guess: number;
  /** 1: the code of the person has this line. */
  readonly add: number;
  readonly truth: number;
  readonly same: number;
  /** The number of the type that the person asks for. `NONE`: no type. */
  readonly picked: number;
};

export interface TemplateModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: "none" | "one" | "endless" | null;
  /** The code of the person, and the type for all that fit. Null: no type fits. */
  readonly lines: readonly Line[];
  readonly template: Template | null;
  /** The type that the person asks for, and the first line that is wrong with it. */
  readonly picked: (Pair & { readonly wrong: Line | null }) | null;
}

export const NONE = -1;
const GUESSES = [null, "none", "one", "endless"] as const;

export const shotOf = FILM.numberOf;

export function model(params: TemplateParams): TemplateModel {
  const lines = LINES.filter((line) => params[line] === 1);
  const pair = PAIRS[params.picked] ?? null;
  const own: Own = { lines, picked: pair };
  const moment: Moment = { shot: momentOf(FILM.at(params.shot), own), own };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: GUESSES[params.guess] ?? null,
    lines,
    template: templateFor(lines),
    picked:
      pair === null
        ? null
        : {
            ...pair,
            wrong: lines.find((line) => !fitsLine(pair, line)) ?? null,
          },
  };
}
