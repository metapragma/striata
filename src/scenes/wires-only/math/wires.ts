/** The functions from two values of a type T to two values of the type T, and what they return. */

/** An input: 0 is the upper one, 1 is the lower one. */
export type Input = 0 | 1;
export type Pair<Value> = readonly [Value, Value];
/** For each of the two results: the input at the other end of its wire. */
export type Wires = Pair<Input>;

export const INPUTS = [0, 1] as const satisfies readonly Input[];

/** All wires that are possible. Two results, and two inputs for each of them. */
export const ALL_WIRES: readonly Wires[] = INPUTS.flatMap((lower) =>
  INPUTS.map((upper): Wires => [upper, lower]),
);
export const SWAP: Wires = [1, 0];
export const SECOND: Wires = [1, 1];

/** What a function with these wires returns. It does not look at the values. */
export const resultsOf = <Value>([upper, lower]: Wires, values: Pair<Value>): Pair<Value> => [
  values[upper],
  values[lower],
];

/** The function for numbers returns the larger number two times. Its wires come from the values. */
export function largerWires([upper, lower]: Pair<number>): Wires {
  return upper >= lower ? [0, 0] : [1, 1];
}

/** The two values that go in. */
export const VALUES = {
  animals: ["cat", "dog"],
  small: ["1", "2"],
  large: ["9", "3"],
  key: ["key", ""],
  equal: ["5", "5"],
} as const satisfies Record<string, Pair<string>>;
export type ValuesId = keyof typeof VALUES;

/** The values that a person can choose in the last step. */
export const CHOICES = ["animals", "large", "equal"] as const satisfies readonly ValuesId[];

export const nameOf = ([upper, lower]: Wires): string =>
  upper === lower ? (upper === 0 ? "first twice" : "second twice") : upper === 0 ? "keep" : "swap";
