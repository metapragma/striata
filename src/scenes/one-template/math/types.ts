/** The types of a function with one input, what the lines of its code ask for, and the type for all that fit. */

/** The first types. There are endlessly many more, for example lists. */
export const TYPES = ["int", "bool", "text", "date"] as const;
export type Type = (typeof TYPES)[number];

/** The type of a function: what goes in, and what comes out. */
export interface Pair {
  readonly input: Type;
  readonly result: Type;
}
/** All pairs of the first types: the input goes from left to right, and the result from above to below. */
export const PAIRS: readonly Pair[] = TYPES.flatMap((result) =>
  TYPES.map((input): Pair => ({ input, result })),
);

/** An unknown type. X goes in, and Y comes out. */
export type Hole = "X" | "Y";
export type Term = Type | Hole;

/** The lines that the code of the function can have. */
export const LINES = ["add", "truth", "same"] as const;
export type Line = (typeof LINES)[number];
export const CODE: Readonly<Record<Line, string>> = {
  add: "x + 1",
  truth: "return true",
  same: "return x",
};

/** What a line asks for: these two must be equal. */
const DEMANDS: Readonly<Record<Line, readonly [Hole, Term]>> = {
  add: ["X", "int"],
  truth: ["Y", "bool"],
  same: ["Y", "X"],
};

/** True if the line is right with these types. */
export function fitsLine({ input, result }: Pair, line: Line): boolean {
  const put = (term: Term): Type => (term === "X" ? input : term === "Y" ? result : term);
  const [left, right] = DEMANDS[line];
  return put(left) === put(right);
}

/** A type with holes, for all types that fit. */
export interface Template {
  readonly input: Term;
  readonly result: Term;
}

const isHole = (term: Term): term is Hole => term === "X" || term === "Y";

/** Makes the two sides of each demand equal. Null: two known types that are not the same must be equal. */
export function templateFor(lines: readonly Line[]): Template | null {
  let now: Template = { input: "X", result: "Y" };
  for (const line of lines) {
    const put = (term: Term): Term => (term === "X" ? now.input : term === "Y" ? now.result : term);
    const [left, right] = DEMANDS[line].map(put) as [Term, Term];
    if (left === right) {
      continue;
    }
    if (!isHole(left) && !isHole(right)) {
      return null;
    }
    // A hole gets the other type at each place where it stands.
    const [hole, other] = isHole(left) ? [left, right] : [right, left];
    const fill = (term: Term): Term => (term === hole ? other : term);
    now = { input: fill(now.input), result: fill(now.result) };
  }
  return now;
}

/** Two types that no template covers without other ones. */
export const MIX: readonly Pair[] = [
  { input: "int", result: "bool" },
  { input: "bool", result: "int" },
];
/** The function at the start of the film. */
export const FIRST: Pair = { input: "int", result: "bool" };

export const samePair = (a: Pair, b: Pair): boolean => a.input === b.input && a.result === b.result;
