/** The five lines of code, the orders that they can have, and what they make. */

export const REGISTERS = ["r1", "r2", "r3"] as const;
export type Register = (typeof REGISTERS)[number];

/** A line changes one register: the new value is the old one, a sign, and a second value. */
interface CodeLine {
  readonly to: Register;
  readonly sign: "+" | "−" | "×";
  readonly by: Register | number;
}
export const CODE = [
  { to: "r1", sign: "+", by: "r2" },
  { to: "r1", sign: "+", by: 4 },
  { to: "r3", sign: "×", by: 2 },
  { to: "r2", sign: "−", by: "r3" },
  { to: "r1", sign: "×", by: "r2" },
] as const satisfies readonly CodeLine[];
/** The number of a line in the first order, from 0 on. */
export type LineId = 0 | 1 | 2 | 3 | 4;
export const LINES: readonly LineId[] = [0, 1, 2, 3, 4];

export const lineAt = (line: LineId): CodeLine => CODE[line];
export const wordsOf = (line: LineId): string => {
  const { to, sign, by } = lineAt(line);
  return `${to} = ${to} ${sign} ${by}`;
};

export type Order = readonly LineId[];
export const FIRST: Order = LINES;

/** All orders of the five lines. The first one is the order of the code. */
export const ORDERS: readonly Order[] = (function all(rest: Order): readonly Order[] {
  return rest.length === 0
    ? [[]]
    : rest.flatMap((line) =>
        all(rest.filter((one) => one !== line)).map((more) => [line, ...more]),
      );
})(LINES);
export const numberOf = (order: Order): number =>
  ORDERS.findIndex((other) => other.every((line, i) => line === order[i]));

/** The same order, but the line at this place goes up by one place. */
export const movedUp = (order: Order, place: number): Order =>
  order.map((line, i) =>
    i === place - 1 ? (order[place] ?? line) : i === place ? (order[place - 1] ?? line) : line,
  );

/** The names of the numbers that the registers have at the start. */
export type Name = "a" | "b" | "c";
export const NAMES: Readonly<Record<Register, Name>> = { r1: "a", r2: "b", r3: "c" };

/** An expression: a name, or a sign between two expressions. A number can be the second one. */
export type Term =
  Name | { readonly sign: "+" | "−" | "×"; readonly left: Term; readonly right: Term | number };

/** A value that a register holds at some time. */
export interface Value {
  readonly register: Register;
  /** The line that makes it. Null: it is there at the start. */
  readonly line: LineId | null;
  readonly term: Term;
  /** The value of the same register before, and the value of another register that the line reads. */
  readonly before: Value | null;
  readonly reads: Value | null;
  /** The longest way up to a value of the start, as a number of steps. */
  readonly depth: number;
}

/** What a run of the code makes, and what the registers hold at the end. */
export interface Run {
  readonly values: readonly Value[];
  readonly ends: Readonly<Record<Register, Value>>;
}

/** The symbolic run. The code runs with names in place of numbers. */
export function runOf(order: Order): Run {
  const start = (register: Register): Value => ({
    register,
    line: null,
    term: NAMES[register],
    before: null,
    reads: null,
    depth: 0,
  });
  let ends: Readonly<Record<Register, Value>> = {
    r1: start("r1"),
    r2: start("r2"),
    r3: start("r3"),
  };
  const values: Value[] = Object.values(ends);
  for (const line of order) {
    const { to, sign, by } = lineAt(line);
    const before = ends[to];
    const reads = typeof by === "number" ? null : ends[by];
    const value: Value = {
      register: to,
      line,
      term: { sign, left: before.term, right: typeof by === "number" ? by : ends[by].term },
      before,
      reads,
      depth: 1 + Math.max(before.depth, reads?.depth ?? 0),
    };
    values.push(value);
    ends = { ...ends, [to]: value };
  }
  return { values, ends };
}

/** The expression as text, with all of its parentheses. Two expressions are the same if their texts are. */
export const textOf = (term: Term | number): string =>
  typeof term === "object"
    ? `(${textOf(term.left)} ${term.sign} ${textOf(term.right)})`
    : `${term}`;

export const sameValue = (a: Value, b: Value): boolean => textOf(a.term) === textOf(b.term);

/** The number that an expression gives for these numbers at the start. */
export type Start = Readonly<Record<Name, number>>;
export function resultOf(term: Term | number, start: Start): number {
  if (typeof term === "number") {
    return term;
  }
  if (typeof term === "string") {
    return start[term];
  }
  const [left, right] = [resultOf(term.left, start), resultOf(term.right, start)];
  return { "+": left + right, "−": left - right, "×": left * right }[term.sign];
}

/** An expression without parentheses: how many times it has each product of names, for example "a b". */
type Sum = ReadonlyMap<string, number>;
function sumOf(term: Term | number): Sum {
  if (typeof term === "number") {
    return new Map([["", term]]);
  }
  if (typeof term === "string") {
    return new Map([[term, 1]]);
  }
  const [left, right] = [sumOf(term.left), sumOf(term.right)];
  const sum = new Map<string, number>();
  const add = (product: string, times: number): void => {
    sum.set(product, (sum.get(product) ?? 0) + times);
  };
  if (term.sign === "×") {
    for (const [a, times] of left) {
      for (const [b, more] of right) {
        add([...a, ...b].sort().join(""), times * more);
      }
    }
  } else {
    for (const [product, times] of left) {
      add(product, times);
    }
    for (const [product, times] of right) {
      add(product, term.sign === "+" ? times : -times);
    }
  }
  return new Map([...sum].filter(([, times]) => times !== 0));
}
/** True if the two expressions give the same number for all numbers at the start. */
export function alwaysEqual(a: Term, b: Term): boolean {
  const [one, other] = [sumOf(a), sumOf(b)];
  return one.size === other.size && [...one].every(([product, n]) => other.get(product) === n);
}
