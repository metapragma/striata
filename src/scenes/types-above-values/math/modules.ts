/** Modules with a type and a value, and functions that make a new module from a module. */

/** `null`: nobody knows it before the run. */
export type Known = string | null;

/** The type, and two values that fit it. */
export interface Module {
  readonly type: string;
  readonly values: readonly [string, string];
}
export const MODULES = [
  { type: "int", values: ["7", "9"] },
  { type: "text", values: ["“hi”", "“yo”"] },
] as const satisfies readonly Module[];
export type ModuleNumber = 0 | 1;
type ValueNumber = 0 | 1;

/**
 * A function from modules to modules. Its type half gets only the type. So the type of the result cannot depend on
 * the value: there is no place for the value.
 */
export interface ModuleFunction {
  readonly name: string;
  readonly type: (type: Known) => Known;
  readonly value: (value: Known) => Known;
}
const ifKnown =
  (change: (word: string) => string) =>
  (word: Known): Known =>
    word === null ? null : change(word);

export const FUNCTIONS = [
  {
    name: "list of",
    type: ifKnown((type) => `${type}[]`),
    value: ifKnown((value) => `[${value}]`),
  },
  {
    name: "as text",
    type: () => "text",
    value: ifKnown((value) => (value.startsWith("“") ? value : `“${value}”`)),
  },
] as const satisfies readonly ModuleFunction[];
export type FunctionNumber = 0 | 1;

/** True if the type of the result is open while the type of the module is open. */
export const needsType = (fn: FunctionNumber): boolean => FUNCTIONS[fn].type(null) === null;

/** For each module: which of its two values it has. */
export type Values = readonly [ValueNumber, ValueNumber];

/** The module that comes out: the type half works on the type, and the value half on the value. `null`: open. */
export function resultOf(
  fn: FunctionNumber,
  input: { readonly type: Known; readonly value: Known },
): { readonly type: Known; readonly value: Known } {
  return { type: FUNCTIONS[fn].type(input.type), value: FUNCTIONS[fn].value(input.value) };
}

/** The rows of a small table with one column, and its pivot: one column for each word, with its count. */
export const TABLE = { head: "size", rows: ["S", "L", "S"] } as const;
export const PIVOT: readonly { readonly head: string; readonly count: number }[] = [
  ...new Set(TABLE.rows),
].map((head) => ({ head, count: TABLE.rows.filter((row) => row === head).length }));
