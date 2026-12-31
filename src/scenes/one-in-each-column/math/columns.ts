/** The inputs, each with its own column of values, and what a person can pick from them. */

/** A column: the name of its input, and the values that are allowed for it. */
export interface Column {
  readonly name: string;
  readonly values: readonly string[];
}

/** Three settings of a program. Two of them have the same words. */
export const SETTINGS = [
  { name: "wifi", values: ["on", "off"] },
  { name: "size", values: ["S", "M", "L"] },
  { name: "sound", values: ["on", "off"] },
] as const satisfies readonly Column[];

/** A statement about a number. Its values are its proofs: a way to write the number as 2 times a number. */
const isEven = (text: string, number: number): Column => ({
  name: `${text} is even`,
  values: Array.from({ length: number }, (_, i) => i + 1)
    .filter((half) => 2 * half === number)
    .map((half) => `2 × ${half}`),
});
export const STATEMENTS: readonly Column[] = [4, 5, 6].map((number) => isEven(`${number}`, number));
/** The first three of the statements for all numbers n: "n + n is even". */
export const SUMS: readonly Column[] = [1, 2, 3].map((n) => isEven(`${n} + ${n}`, n + n));

/** All words of the settings, each one time. This is the one type for all results. */
export const ALL_VALUES: readonly string[] = [
  ...new Set(SETTINGS.flatMap(({ values }): readonly string[] => values)),
];

/** For each column: the place of the picked value in it, or null if nothing is picked. */
export type Picks = readonly (number | null)[];

/** One pick in each column. If one column is empty, there is no such list. */
export function functionsOf(columns: readonly Column[]): readonly Picks[] {
  return columns.reduce<readonly Picks[]>(
    (all, { values }) => all.flatMap((picks) => values.map((_, i) => [...picks, i])),
    [[]],
  );
}

/** One pick in all columns. */
export function pairsOf(columns: readonly Column[]): readonly Picks[] {
  return columns.flatMap(({ values }, at) =>
    values.map((_, i) => columns.map((_, other) => (other === at ? i : null))),
  );
}

export type Kind = "function" | "pair" | "open" | "nothing";
/** What the picks are: one in each column, one in all, or neither. */
export function kindOf(picks: Picks): Kind {
  const count = picks.filter((pick) => pick !== null).length;
  return count === 0
    ? "nothing"
    : count === picks.length
      ? "function"
      : count === 1
        ? "pair"
        : "open";
}
