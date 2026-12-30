/**
 * Rules that give each row a box, and what a join of box with box finds. A rule
 * that is a function of the id gives equal ids the same box. A rule that looks at
 * the place of the row in the table does not.
 */

interface WithId {
  readonly id: number;
}

/** The box of a row, from its id and from its place in the table. */
export type Rule = (id: number, place: number) => number;

/** The count of the boxes, or of the machines. */
export const BOXES = 3;
export const EVERY_BOX = Array.from({ length: BOXES }, (_, box) => box);
/** Each range of ids has this width: 10 to 20, 30 to 40, and 50 to 60. */
const RANGE = 20;

export const RULES = {
  rest: (id) => id % BOXES,
  range: (id) => Math.floor((id - 1) / RANGE),
  turn: (_, place) => place % BOXES,
} as const satisfies Record<string, Rule>;
export type RuleId = keyof typeof RULES;
export const RULE_IDS = Object.keys(RULES) as readonly RuleId[];

/** The name of each rule in the picture. */
export const RULE_WORDS: Readonly<Record<RuleId, string>> = {
  rest: `id mod ${BOXES}`,
  range: "id range",
  turn: "in turn",
};

export const boxesBy = (rule: Rule, rows: readonly WithId[]): readonly number[] =>
  rows.map(({ id }, place) => rule(id, place));

/** A row of the left table and a row of the right table with the same id, by their places. */
export type Pair = readonly [left: number, right: number];

export const pairsOf = (left: readonly WithId[], right: readonly WithId[]): readonly Pair[] =>
  right.flatMap(({ id }, j) =>
    left.flatMap((row, i): readonly Pair[] => (row.id === id ? [[i, j]] : [])),
  );

/** The pairs whose rows are in two different boxes. A join of box with box does not find them. */
export function leaving(
  pairs: readonly Pair[],
  left: readonly number[],
  right: readonly number[],
): readonly Pair[] {
  return pairs.filter(([i, j]) => left[i] !== right[j]);
}

/** The place of each row in its box. Rows with the same id stand together, from the first of them on. */
export function slotsOf(rows: readonly WithId[], boxes: readonly number[]): readonly number[] {
  const first = (place: number): number => rows.findIndex(({ id }) => id === rows[place]?.id);
  const before = (a: number, b: number): number => first(a) - first(b) || a - b;
  return rows.map((_, place) => {
    const together = [...rows.keys()].filter((other) => boxes[other] === boxes[place]);
    return together.sort(before).indexOf(place);
  });
}

/** How many rows each box has. */
export const sizesOf = (boxes: readonly number[]): readonly number[] =>
  EVERY_BOX.map((box) => boxes.filter((own) => own === box).length);

/** The count of the rows with one id in one box. */
export interface Total {
  readonly id: number;
  readonly box: number;
  readonly count: number;
}

/** Each box adds up its own rows: one total for each id that it has. */
export function totalsIn(rows: readonly WithId[], boxes: readonly number[]): readonly Total[] {
  const totals: Total[] = [];
  rows.forEach(({ id }, place) => {
    const box = boxes[place] ?? 0;
    const i = totals.findIndex((total) => total.id === id && total.box === box);
    const before = totals[i];
    if (before === undefined) {
      totals.push({ id, box, count: 1 });
    } else {
      totals[i] = { ...before, count: before.count + 1 };
    }
  });
  return totals;
}

/** With boxes, each row is read, written to its box, and read again for the join. */
export const WITH_BOXES = { reads: 2, writes: 1 } as const;

/** Rows that go through the memory in all, read or written, for a join of two tables. */
export const COST = {
  /** For each memory load of the left table, the whole right table is read. */
  withoutBoxes: (left: number, right: number, memory: number): number =>
    left + Math.ceil(left / memory) * right,
  withBoxes: (left: number, right: number): number =>
    (WITH_BOXES.reads + WITH_BOXES.writes) * (left + right),
} as const;
