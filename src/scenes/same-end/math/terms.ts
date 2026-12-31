/** Terms with numbers and one unknown number, and the steps that calculate them. */

export type Term = number | "x" | Pair;
interface Pair {
  readonly sign: "+" | "×";
  readonly left: Term;
  readonly right: Term;
}

const pair = (sign: Pair["sign"], left: Term, right: Term): Pair => ({ sign, left, right });
const isPair = (term: Term): term is Pair => typeof term === "object";

/** The term as text. Two terms are the same if their texts are the same. */
export function textOf(term: Term): string {
  if (!isPair(term)) {
    return `${term}`;
  }
  const { sign, left, right } = term;
  // A row of sums starts at the left. Another start has parentheses. No product here has a sum in it.
  const end = isPair(right) && right.sign === "+" ? `(${textOf(right)})` : textOf(right);
  return `${textOf(left)}${sign === "×" ? "×" : " + "}${end}`;
}

/** The new rule: a + b + x becomes a + (b + x), for two numbers a and b. */
function movedOf({ left, right }: Pair): readonly Term[] {
  return right === "x" &&
    isPair(left) &&
    left.sign === "+" &&
    typeof left.left === "number" &&
    typeof left.right === "number"
    ? [pair("+", left.left, pair("+", left.right, right))]
    : [];
}

/** All terms that one step can make. A step calculates a product or a sum of two numbers, at any place. */
export function stepsOf(term: Term, hasRule = false): readonly Term[] {
  if (!isPair(term)) {
    return [];
  }
  const { sign, left, right } = term;
  if (typeof left === "number" && typeof right === "number") {
    return [sign === "×" ? left * right : left + right];
  }
  return [
    ...stepsOf(right, hasRule).map((next) => pair(sign, left, next)),
    ...stepsOf(left, hasRule).map((next) => pair(sign, next, right)),
    ...(hasRule ? movedOf(term) : []),
  ];
}

/** The number of steps from a term down to its end. It is the same for each order of the steps. */
export function stepsLeft(term: Term): number {
  const [next] = stepsOf(term);
  return next === undefined ? 0 : 1 + stepsLeft(next);
}

/** The way down: the term, and then always the first step that is possible. */
export function wayDown(term: Term): readonly Term[] {
  const [next] = stepsOf(term);
  return next === undefined ? [term] : [term, ...wayDown(next)];
}

/** Terms by their texts, with all terms that steps can make from them. */
export function downFrom(tops: readonly Term[], hasRule = false): ReadonlyMap<string, Term> {
  const found = new Map<string, Term>();
  const look = (term: Term): void => {
    if (!found.has(textOf(term))) {
      found.set(textOf(term), term);
      stepsOf(term, hasRule).forEach(look);
    }
  };
  tops.forEach(look);
  return found;
}

const sumWith = (a: Term, b: Term): Term => pair("+", pair("+", a, b), "x");
const product = (a: number, b: number): Term => pair("×", a, b);

/** The terms at the top of each group. All other terms come from them by steps. */
export const TOPS = {
  first: [sumWith(product(2, 3), product(2, 2)), sumWith(product(1, 6), product(2, 2))],
  second: [sumWith(product(2, 3), product(1, 5))],
} as const satisfies Record<string, readonly Term[]>;
export type GroupId = keyof typeof TOPS;
export const GROUPS = ["first", "second"] as const satisfies readonly GroupId[];

/** The texts of the terms that a person can choose. */
export const CHOICES: readonly string[] = GROUPS.flatMap((group) => [
  ...downFrom(TOPS[group]).keys(),
]);
/** The number for "no term". */
export const NONE = -1;
export const numberOf = (text: string | null): number =>
  text === null ? NONE : CHOICES.indexOf(text);
