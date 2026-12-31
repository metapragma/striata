/**
 * A window as a rule: it says which rows are in the set of a row. The value of a row comes from its set.
 */
import { DAYS, FLIES, type Flight } from "./tables";

/** A row and its place in the table. */
interface Spot {
  readonly row: Flight;
  readonly place: number;
}
export interface Rule {
  readonly id: string;
  /** The words on the button. */
  readonly name: string;
  /** The same rule in SQL. */
  readonly sql: string;
  /** What the value of a row is: the sum of the hours in its set, or the number of its rows plus one. */
  readonly value: "sum" | "rank";
  /** True: the other row is in the set of this row. */
  readonly has: (own: Spot, other: Spot) => boolean;
}

const day = ({ row }: Spot): number => DAYS.indexOf(row.day);
const samePilot: Rule["has"] = (own, other) => own.row.id === other.row.id;
const upToDay: Rule["has"] = (own, other) => day(other) <= day(own);

export const RULES = [
  {
    id: "pilot",
    name: "same pilot",
    sql: "sum(hours) over (partition by id)",
    value: "sum",
    has: samePilot,
  },
  {
    id: "day",
    name: "up to its day",
    sql: "sum(hours) over (order by day)",
    value: "sum",
    has: upToDay,
  },
  {
    id: "both",
    name: "pilot, up to day",
    sql: "sum(hours) over (partition by id order by day)",
    value: "sum",
    has: (own, other) => samePilot(own, other) && upToDay(own, other),
  },
  {
    id: "longer",
    name: "longer flights",
    sql: "rank() over (order by hours desc)",
    value: "rank",
    has: (own, other) => other.row.hours > own.row.hours,
  },
  {
    id: "row",
    name: "up to its row",
    sql: "sum(hours) over (order by day rows unbounded preceding)",
    value: "sum",
    has: (own, other) => other.place <= own.place,
  },
  {
    id: "two",
    name: "two rows",
    sql: "sum(hours) over (order by day rows 1 preceding)",
    value: "sum",
    has: (own, other) => other.place <= own.place && other.place >= own.place - 1,
  },
] as const satisfies readonly Rule[];
export type RuleId = (typeof RULES)[number]["id"];
export const RULE_IDS = RULES.map(({ id }) => id);

/** The places of all rows. */
export const PLACES: readonly number[] = FLIES.map((_, place) => place);
const spotOf = (place: number): Spot => ({ row: FLIES[place] ?? FLIES[0], place });

/** The places of the rows in the set of a row. */
export const setOf = ({ has }: Rule, place: number): readonly number[] =>
  PLACES.filter((other) => has(spotOf(place), spotOf(other)));
const hoursOf = (places: readonly number[]): number =>
  places.reduce((sum, place) => sum + (FLIES[place]?.hours ?? 0), 0);
export function worthOf(rule: Rule, place: number): number {
  const set = setOf(rule, place);
  return rule.value === "sum" ? hoursOf(set) : set.length + 1;
}

/** Rows with equal sets are one group. For each row: the place of its group, and the first row of the group. */
export function groupOf(
  rule: Rule,
  place: number,
): { readonly group: number; readonly first: number } {
  const names = PLACES.map((one) => setOf(rule, one).join(" "));
  const first = names.indexOf(names[place] ?? "");
  return { group: new Set(names.slice(0, first)).size, first };
}
