/**
 * A small program with a function in a function, and three rules for the types at each use of it:
 *
 *     f = (x) => {
 *       log = (y) => { print(y); return x }
 *       trim(log(1))
 *       log("a")
 *     }
 *     f(5)
 *
 * `log` takes a value of the type Y and gives a value of the type X.
 */

/** What each use of `log` gets: nothing of its own, its own Y, or its own Y and its own X. */
export const RULES = ["share", "own", "all"] as const;
export type Rule = (typeof RULES)[number];

/** The values that go into `log`, and their types. */
export const VALUES = ["1", '"a"'] as const;
export type Value = (typeof VALUES)[number];
export type Known = "int" | "text";
export const typeOf = (value: Value): Known => (value === "1" ? "int" : "text");

/** What a person can change in the program: the two values, and if `trim` takes the first result. */
export interface Program {
  readonly values: readonly [Value, Value];
  readonly trim: boolean;
}

export interface Verdict {
  /** Y must be int and text. */
  readonly ownFails: boolean;
  /** X must be int, because of `f(5)`, and text, because `trim` takes only a text. */
  readonly outerFails: boolean;
  /** The compiler finds no error. */
  readonly fits: boolean;
  /** `trim` gets a number when the program runs. The rule of the compiler does not change this. */
  readonly crashes: boolean;
}

export function judge(rule: Rule, { values: [first, second], trim }: Program): Verdict {
  const ownFails = rule === "share" && typeOf(first) !== typeOf(second);
  const outerFails = rule !== "all" && trim;
  return { ownFails, outerFails, fits: !ownFails && !outerFails, crashes: trim };
}
