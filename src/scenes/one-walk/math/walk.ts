/**
 * The walk through two sorted lists of ids. It has one place in each list. The
 * comparison of the two ids says which side moves on, and no side ever goes back.
 */

/** What the walk does at two equal ids. */
export type RuleId = "left" | "right" | "both" | "keep";
export const RULE_IDS: readonly RuleId[] = ["right", "left", "both", "keep"];

/** The place of a row at the left, and of a row at the right. */
export type Pair = readonly [left: number, right: number];

export interface Stop {
  /** The place in each list. The place after the last row is the end of the list. */
  readonly at: Pair;
  /** How the id at the left compares with the id at the right. */
  readonly sign: "<" | "=" | ">";
  /** The rows at the right that the walk keeps: from its place up to this place. */
  readonly kept: number;
}

export interface Walk {
  readonly stops: readonly Stop[];
  readonly pairs: readonly Pair[];
}

/** The place after the last row that has the same id as the row at `from`. */
export function endOfGroup(ids: readonly number[], from: number): number {
  let end = from;
  while (end < ids.length && ids[end] === ids[from]) {
    end += 1;
  }
  return end;
}

/** Both lists are sorted from the smallest id to the largest one. */
export function walk(left: readonly number[], right: readonly number[], rule: RuleId): Walk {
  const stops: Stop[] = [];
  const pairs: Pair[] = [];
  let [i, j] = [0, 0];
  while (i < left.length && j < right.length) {
    const [a, b] = [left[i] ?? 0, right[j] ?? 0];
    const sign = a < b ? "<" : a > b ? ">" : "=";
    const kept = rule === "keep" && sign === "=" ? endOfGroup(right, j) : j + 1;
    stops.push({ at: [i, j], sign, kept });
    if (sign === "<") {
      i += 1;
    } else if (sign === ">") {
      j += 1;
    } else if (rule === "keep") {
      // Each row at the left with this id meets all rows that the walk keeps.
      const end = endOfGroup(left, i);
      for (; i < end; i += 1) {
        for (let own = j; own < kept; own += 1) {
          pairs.push([i, own]);
        }
      }
      j = kept;
    } else {
      pairs.push([i, j]);
      i += rule === "right" ? 0 : 1;
      j += rule === "left" ? 0 : 1;
    }
  }
  return { stops, pairs };
}

/**
 * How many times each row comes into the memory, on the walk that keeps the group. A
 * row that stays there is read only one time.
 */
export function readsOf(left: readonly number[], right: readonly number[]) {
  const reads = { left: left.map(() => 0), right: right.map(() => 0) };
  let before = { left: [0, 0], right: [0, 0] };
  for (const { at, sign, kept } of walk(left, right, "keep").stops) {
    const [i, j] = at;
    const now = { left: [i, sign === "=" ? endOfGroup(left, i) : i + 1], right: [j, kept] };
    for (const side of ["left", "right"] as const) {
      const [[from = 0, to = 0], [first = 0, last = 0]] = [now[side], before[side]];
      for (let row = from; row < to; row++) {
        const stayed = first <= row && row < last;
        reads[side][row] = (reads[side][row] ?? 0) + (stayed ? 0 : 1);
      }
    }
    before = now;
  }
  return reads;
}

/** All pairs of rows with equal ids: the join. */
export const pairsOf = (left: readonly number[], right: readonly number[]): readonly Pair[] =>
  left.flatMap((a, i) => right.flatMap((b, j): Pair[] => (a === b ? [[i, j]] : [])));

/** The operators that write ids, each id at most one time. */
export type SetId = "union" | "intersection" | "difference";
export const SET_IDS: readonly SetId[] = ["union", "intersection", "difference"];

export type Case = "only left" | "both" | "only right";
/** What an operator writes. This is the only difference between the three. */
const WRITES: Readonly<Record<SetId, readonly Case[]>> = {
  union: ["only left", "both", "only right"],
  intersection: ["both"],
  difference: ["only left"],
};

/** The same walk, for two sorted lists without repeats. It goes on until both lists end. */
export function casesOf(
  left: readonly number[],
  right: readonly number[],
): readonly { readonly id: number; readonly is: Case }[] {
  const cases: { id: number; is: Case }[] = [];
  let [i, j] = [0, 0];
  while (i < left.length || j < right.length) {
    const [a, b] = [left[i] ?? Number.POSITIVE_INFINITY, right[j] ?? Number.POSITIVE_INFINITY];
    cases.push({ id: Math.min(a, b), is: a < b ? "only left" : a > b ? "only right" : "both" });
    i += a <= b ? 1 : 0;
    j += b <= a ? 1 : 0;
  }
  return cases;
}

export const writes = (set: SetId, is: Case): boolean => WRITES[set].includes(is);
