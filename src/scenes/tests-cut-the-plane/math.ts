/**
 * A program reads one cell of an array. Each run is a pair: the index, and the length of the array.
 * Each test before the read stops some of the runs. The read is safe if every run that is left
 * finds a cell. So a compiler does not run the program: it compares two sets of pairs.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `runs.ts` has the
 * runs, the cells and the tests, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment, type Own } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { badRuns, hasCell, LENGTHS, type Run, stopOf, type Test } from "./math/runs";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type CutParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: which arrays have a bad run? 1: none, 2: only the empty one, 3: each one. 0: no answer. */
  readonly guess: number;
  /** 1: the program of the person tests that the index is 0 or more. */
  readonly low: number;
  /** The test with the length. 0: none, 1: less than, 2: at most. */
  readonly upper: number;
  /** The run that the person looks at. The length `NO_RUN`: none. */
  readonly runIndex: number;
  readonly runLength: number;
};

/** What happens in the run that the person looks at. */
export type Outcome = "stops" | "finds" | "fails";

export interface CutModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The number of runs in the picture that find no cell, without a test. */
  readonly without: number;
  readonly guess: "none" | "empty" | "each" | null;
  /** The program of the person: how many runs in the picture find no cell. */
  readonly bad: number;
  readonly run: (Run & { readonly outcome: Outcome }) | null;
  /** True: the person has no test and looks at no run. */
  readonly untouched: boolean;
}

export const NO_RUN = -1;
const GUESSES = [null, "none", "empty", "each"] as const;
const UPPER: readonly (readonly Test[])[] = [[], ["less"], ["atMost"]];

const outcomeOf = (tests: readonly Test[], run: Run): Outcome =>
  stopOf(tests, run) !== null ? "stops" : hasCell(run) ? "finds" : "fails";

export const shotOf = FILM.numberOf;

export function model(params: CutParams): CutModel {
  const tests: readonly Test[] = [
    ...(params.low === 1 ? (["low"] as const) : []),
    ...(UPPER[params.upper] ?? []),
  ];
  const run = LENGTHS.includes(params.runLength)
    ? { index: params.runIndex, length: params.runLength }
    : null;
  const own: Own = { tests, run };
  const moment: Moment = { shot: FILM.at(params.shot), own };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    without: badRuns([]).length,
    guess: GUESSES[params.guess] ?? null,
    bad: badRuns(tests).length,
    run: run === null ? null : { ...run, outcome: outcomeOf(tests, run) },
    untouched: tests.length === 0 && run === null,
  };
}
