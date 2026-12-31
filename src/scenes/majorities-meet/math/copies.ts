/**
 * Five copies of one fact, the groups that a write and a read use, and the rule
 * that says when two such groups must meet. The data is our own.
 */

/** The machines, from left to right. Each one has one copy. */
export const COPIES = [0, 1, 2, 3, 4] as const;
export type Copy = (typeof COPIES)[number];

/** The base of one pilot, before and after each write. */
export const VALUES = [
  { base: "Oslo", version: 7 },
  { base: "Rome", version: 8 },
  { base: "Kyiv", version: 9 },
] as const;
/** The number of a value in `VALUES`. A later value has a larger number. */
export type ValueId = 0 | 1 | 2;
export const VALUE_IDS = [0, 1, 2] as const satisfies readonly ValueId[];
export const [OLD, NEW, NEXT] = VALUE_IDS;

/** What each machine has. */
export type State = Readonly<Record<Copy, ValueId>>;

export const everywhere = (value: ValueId): State => ({
  0: value,
  1: value,
  2: value,
  3: value,
  4: value,
});
/** The machines of the group have the new value now. The others keep what they have. */
export const afterWrite = (state: State, group: readonly Copy[], value: ValueId): State => ({
  ...state,
  ...Object.fromEntries(group.map((copy) => [copy, value])),
});

/** More than half of all copies. */
export const majorityOf = (copies: number): number => Math.floor(copies / 2) + 1;

/** Two groups can have no copy in common exactly if there is room for both of them. */
export const canMiss = (copies: number, written: number, read: number): boolean =>
  written + read <= copies;

/** The reader takes the value with the largest number. */
export function newestOf(state: State, group: readonly Copy[]): ValueId | null {
  const found = group.map((copy) => state[copy]);
  return VALUE_IDS.findLast((value) => found.includes(value)) ?? null;
}

/** The machines that get a write, one after the other. They are not neighbours. */
export const WRITE_ORDER = [0, 2, 4, 1, 3] as const satisfies readonly Copy[];
