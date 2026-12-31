/** Step 1: equal ids are far from each other, until both tables are sorted. */
import { ALL, type NamedShot, NO_SHOT } from "../../../../math/shots/parts";
import type { Shot } from "../../../../math/shots/shot";
import type { Form } from "../form";
import { atRest, linksOf, namesOf, PAIRS, rowsOf } from "../stand";
import { FIRST_ORDER, KEYS, SIDES, type Side } from "../tables";

interface Sorting {
  readonly order: Record<Side, readonly number[]>;
  /** The rows that this turn takes out and puts in at their place. */
  readonly moved: readonly string[];
}

/** One row goes to its place between the rows above it, which are in order. */
function insert(order: readonly number[], place: number) {
  const own = order[place] ?? 0;
  const above = order.slice(0, place);
  const to = above.filter((other) => other < own).length;
  return {
    order: [...above.slice(0, to), own, ...above.slice(to), ...order.slice(place + 1)],
    moved: to < place ? [own] : [],
  };
}

/** Each turn puts the next row of each table at its place. */
export function turnsOfSort(): readonly Sorting[] {
  let order: Record<Side, readonly number[]> = { ...FIRST_ORDER };
  return KEYS.left.slice(1).map((_, i) => {
    const [left, right] = SIDES.map((side) => insert(order[side], i + 1));
    order = { left: left?.order ?? [], right: right?.order ?? [] };
    const keys = (side: Side, rows: readonly number[] = []): string[] =>
      rows.map((own) => KEYS[side][own] ?? "");
    return { order, moved: [...keys("left", left?.moved), ...keys("right", right?.moved)] };
  });
}

export function sortSteps(form: Form): NamedShot[] {
  const first = atRest(form, FIRST_ORDER);
  const start: Shot = { ...NO_SHOT, rows: rowsOf(form, first, ALL), words: namesOf(form, first) };
  const lines = { links: linksOf(PAIRS) };
  const turns = turnsOfSort().map(({ order, moved }, i): NamedShot => {
    const rows = rowsOf(form, atRest(form, order), ALL);
    const own = Object.fromEntries(moved.map((key) => [key, [0, 1] as const]));
    return [`sort ${i + 1}`, { ...start, ...lines, rows, turns: own }];
  });
  return [
    ["start", { ...start, links: linksOf(PAIRS, { way: 0 }) }],
    ["lines", { ...start, ...lines }],
    ...turns,
    ["sorted", { ...start, rows: rowsOf(form, atRest(form), ALL) }],
  ];
}
