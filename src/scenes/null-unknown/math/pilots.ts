/**
 * The pilots, the questions, and the three answers of a test. The answers are places in one line: no,
 * unknown, yes. "Not" turns the line round, so the middle stays. "And" takes the lowest of some
 * answers.
 */
import { hasBit } from "../../../math/bits";

export const NO = 0;
export const UNKNOWN = 1;
export const YES = 2;

export interface Pilot {
  readonly name: string;
  readonly id: number;
  readonly hours: number;
  /** The place of the pilot in a set of pilots that is one number. */
  readonly bit: number;
}

export const PILOTS: readonly Pilot[] = (
  [
    ["Ada", 5200],
    ["Bo", 3100],
    ["Chen", 2800],
    ["Dara", 4400],
    ["Eli", 6100],
  ] as const
).map(([name, hours], i) => ({ name, hours, id: 10 * (i + 1), bit: 2 ** i }));
export const ALL_PILOTS = 2 ** PILOTS.length - 1;

/** In the film, only the cell of Chen is empty. */
export const CHEN = 4;

export const LIMIT = 5000;
/** The pilots who flew OS1. */
export const FLEW = [10, 40] as const;

/** A cell without a value is `null`. */
export type Cell = number | null;

const answerOf = (is: boolean): number => (is ? YES : NO);
export const not = (answer: number): number => NO + YES - answer;
const and = (answers: readonly number[]): number => Math.min(YES, ...answers);

/** The questions about the hours, in the order of the picture. */
export const QUESTIONS = ["under", "other", "empty"] as const;
export type QuestionId = (typeof QUESTIONS)[number];

const TESTS: Readonly<Record<QuestionId, (hours: Cell) => number>> = {
  under: (hours) => (hours === null ? UNKNOWN : answerOf(hours < LIMIT)),
  other: (hours) => not(TESTS.under(hours)),
  empty: (hours) => answerOf(hours === null),
};

/** The hours in the table. `gone`: the pilots whose cell is empty. */
export const hoursOf = ({ hours, bit }: Pilot, gone: number): Cell =>
  hasBit(gone, bit) ? null : hours;

/** The answer for each pilot. */
export const answersTo = (question: QuestionId, gone: number): readonly number[] =>
  PILOTS.map((pilot) => TESTS[question](hoursOf(pilot, gone)));

/** "id not in" a list: the id is different from each item. */
export const notInList = (list: readonly Cell[]): readonly number[] =>
  PILOTS.map(({ id }) =>
    and(list.map((item) => (item === null ? UNKNOWN : answerOf(item !== id)))),
  );

/** The names of the pilots with a yes. */
export const namesOf = (answers: readonly number[]): readonly string[] =>
  PILOTS.filter((_, i) => answers[i] === YES).map(({ name }) => name);
