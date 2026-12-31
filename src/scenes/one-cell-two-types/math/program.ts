/**
 * Line 1 makes a list, line 2 puts a value into it, and line 3 gives each element to `trim`.
 *
 *     list = []                      list = () => []
 *     list.push(5)                   list().push(5)
 *     list.map(trim)                 list().map(trim)
 *
 * At the left, all lines have the same list. At the right, each call makes a new one.
 */
export const VALUES = ["5", '"a"'] as const;
export type Value = (typeof VALUES)[number];
export type Known = "int" | "text";
export const typeOf = (value: Value): Known => (value === "5" ? "int" : "text");

export interface Program {
  /** Line 1 is a function that makes a list, and not a list. */
  readonly isFunction: boolean;
  /** What line 2 puts into the list. */
  readonly value: Value;
  /** Line 2 puts its value into the list. If not, it only gives each element to `half`. */
  readonly puts: boolean;
}
export const FIRST_PROGRAM: Program = { isFunction: false, value: "5", puts: true };

/** What the compiler does with the unknown type of line 1. "one": one type for all uses. "each": a copy for each use. */
export const RULES = ["each", "one"] as const;
export type Rule = (typeof RULES)[number];

/** The types of the elements that line 2 and line 3 need. `half` takes only a number, and `trim` only a text. */
export const needsOf = ({ value, puts }: Program): readonly [Known, Known] => [
  puts ? typeOf(value) : "int",
  "text",
];

/** What is in the list of each line when this line has run. `null`: there is no list yet. */
export const listsOf = ({
  isFunction,
  value,
  puts,
}: Program): readonly [readonly Value[] | null, readonly Value[], readonly Value[]] => {
  const values = puts ? [value] : [];
  return isFunction ? [null, values, []] : [[], values, values];
};

export interface Verdict {
  /** The compiler finds no error. */
  readonly fits: boolean;
  /** `trim` gets a value that is not a text, if the program runs. */
  readonly crashes: boolean;
}

export function judge(rule: Rule, program: Program): Verdict {
  const [second, third] = needsOf(program);
  return {
    fits: rule === "each" || second === third,
    crashes: listsOf(program)[2].some((value) => typeOf(value) !== third),
  };
}
