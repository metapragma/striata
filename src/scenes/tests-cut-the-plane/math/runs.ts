/**
 * The runs of a program that reads one cell of an array. A run is a pair of two numbers: the index
 * that the program reads, and the length of the array. A test lets only some of the runs go on.
 */

export interface Run {
  readonly index: number;
  readonly length: number;
}

const FIRST_INDEX = -2;
const LAST_INDEX = 5;
const LONGEST = 4;

/** The part of the numbers that the picture shows. */
export const INDEXES: readonly number[] = Array.from(
  { length: LAST_INDEX - FIRST_INDEX + 1 },
  (_, i) => FIRST_INDEX + i,
);
export const LENGTHS: readonly number[] = Array.from({ length: LONGEST + 1 }, (_, i) => i);
export const RUNS: readonly Run[] = LENGTHS.flatMap((length) =>
  INDEXES.map((index) => ({ index, length })),
);

/** An array has the cells from 0 on, and as many as its length says. */
export const hasCell = ({ index, length }: Run): boolean => 0 <= index && index < length;

/** The tests that a program can have before its read. */
export const TESTS = ["low", "less", "atMost"] as const;
export type Test = (typeof TESTS)[number];

const PASSES: Readonly<Record<Test, (run: Run) => boolean>> = {
  low: ({ index }) => index >= 0,
  less: ({ index, length }) => index < length,
  atMost: ({ index, length }) => index <= length,
};
export const passes = (test: Test, run: Run): boolean => PASSES[test](run);

/** The first test that stops a run, or null: the run goes on to the read. */
export const stopOf = (tests: readonly Test[], run: Run): Test | null =>
  TESTS.find((test) => tests.includes(test) && !passes(test, run)) ?? null;

/** The runs that go on to the read and find no cell. */
export const badRuns = (tests: readonly Test[], runs: readonly Run[] = RUNS): readonly Run[] =>
  runs.filter((run) => stopOf(tests, run) === null && !hasCell(run));
