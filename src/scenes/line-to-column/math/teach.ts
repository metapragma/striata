/**
 * Trainees, teachers, and the lines between them. A line fits into a column if no row on that side has two
 * lines: a cell holds one id. If both sides have a row with two lines, the lines need their own table.
 */
import { hasBit } from "../../../math/bits";

export interface Person {
  readonly id: number;
  readonly name: string;
}
export const TRAINEES: readonly Person[] = [
  { id: 1, name: "Mira" },
  { id: 2, name: "Jonas" },
  { id: 3, name: "Elif" },
  { id: 4, name: "Timo" },
  { id: 5, name: "Nele" },
];
export const TEACHERS: readonly Person[] = [
  { id: 70, name: "Falk" },
  { id: 80, name: "Greta" },
  { id: 90, name: "Igor" },
];
export type Side = "trainees" | "teachers";

/** A line from a trainee to a teacher: the places of the two in their tables. */
export interface Pair {
  readonly trainees: number;
  readonly teachers: number;
}
/** All lines that are possible, in the order of the trainees. */
export const PAIRS: readonly Pair[] = TRAINEES.flatMap((_, trainees) =>
  TEACHERS.map((_teacher, teachers) => ({ trainees, teachers })),
);
export const pairOf = (number: number): Pair => {
  const pair = PAIRS[number];
  if (pair === undefined) {
    throw new Error(`There is no line ${number}.`);
  }
  return pair;
};
/** The number of the line between two names. */
export function lineOf(trainee: string, teacher: string): number {
  const at = (people: readonly Person[], name: string) =>
    people.findIndex((one) => one.name === name);
  const [trainees, teachers] = [at(TRAINEES, trainee), at(TEACHERS, teacher)];
  return PAIRS.findIndex((pair) => pair.trainees === trainees && pair.teachers === teachers);
}

/** The lines of the film, in the order in which they come. */
export const START: readonly number[] = [
  lineOf("Mira", "Falk"),
  lineOf("Elif", "Greta"),
  lineOf("Jonas", "Greta"),
  lineOf("Nele", "Greta"),
];
/** The second line of Jonas. */
export const SECOND = lineOf("Jonas", "Falk");

/** True: no row on this side has two lines, so each of its cells holds one id or none. */
export function fitsAt(side: Side, lines: readonly number[]): boolean {
  const rows = lines.map((line) => pairOf(line)[side]);
  return new Set(rows).size === rows.length;
}

/** The lines that a number names: each of its binary digits is one line. */
export const linesIn = (mask: number): readonly number[] =>
  PAIRS.map((_, line) => line).filter((line) => hasBit(mask, 2 ** line));
export const maskOf = (lines: readonly number[]): number =>
  lines.reduce((mask, line) => mask + 2 ** line, 0);
/** The number of all lines together. */
export const ALL_LINES = 2 ** PAIRS.length - 1;
