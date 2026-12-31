/**
 * The plan, and the two orders of its work. A job is one operation for one row. Both orders have the
 * same jobs. One order does an operation for all rows before the next operation starts. The other one
 * takes a row through all operations before the next row starts.
 */

export interface Flight {
  readonly id: number;
  readonly code: string;
  readonly day: string;
}

/** The flights and the pilots of the join scene. */
export const FLIES: readonly Flight[] = [
  { id: 10, code: "OS1", day: "Mon" },
  { id: 10, code: "OS2", day: "Fri" },
  { id: 20, code: "LM7", day: "Mon" },
  { id: 40, code: "OS1", day: "Fri" },
  { id: 50, code: "KV3", day: "Tue" },
  { id: 50, code: "KV4", day: "Fri" },
];
const PILOTS: ReadonlyMap<number, string> = new Map([
  [10, "Ada"],
  [20, "Bo"],
  [30, "Chen"],
  [40, "Dara"],
  [50, "Eli"],
]);
export const pilotOf = ({ id }: Flight): string => PILOTS.get(id) ?? "";

export interface Condition {
  readonly words: string;
  readonly passes: (flight: Flight) => boolean;
}
export const CONDITIONS: readonly Condition[] = [
  { words: "day = Fri", passes: ({ day }) => day === "Fri" },
  { words: "day = Mon", passes: ({ day }) => day === "Mon" },
  { words: "code = KV4", passes: ({ code }) => code === "KV4" },
];

export const OPERATIONS = ["where", "join", "sort"] as const;
export type Operation = (typeof OPERATIONS)[number];

/** What a person can change in the plan: the condition, by its place, and if there is a sort at the end. */
export interface Plan {
  readonly condition: number;
  readonly sort: boolean;
}

/** One move: one operation for one row. */
export interface Job {
  /** The place of the flight in the table, from 0 on. */
  readonly row: number;
  readonly operation: Operation;
}

export const ORDERS = ["by operation", "by row"] as const;
export type Order = (typeof ORDERS)[number];

export const passes = ({ condition }: Plan, row: number): boolean => {
  const flight = FLIES[row];
  return flight !== undefined && CONDITIONS[condition]?.passes(flight) === true;
};
const ROWS: readonly number[] = FLIES.map((_, row) => row);
/** The rows that pass the condition, in the order of the table. */
export const passing = (plan: Plan): readonly number[] => ROWS.filter((row) => passes(plan, row));

/** The operations that a row goes through. A row that does not pass stops at "where". */
const pathOf = (plan: Plan, row: number): readonly Operation[] =>
  OPERATIONS.filter(
    (operation) =>
      operation === "where" || (passes(plan, row) && (operation === "join" || plan.sort)),
  );

/** All jobs of the plan, in one of the two orders. Job `i` is done at the move `i + 1`. */
export function jobsOf(plan: Plan, order: Order): readonly Job[] {
  return order === "by row"
    ? ROWS.flatMap((row) => pathOf(plan, row).map((operation) => ({ row, operation })))
    : OPERATIONS.flatMap((operation) =>
        ROWS.filter((row) => pathOf(plan, row).includes(operation)).map((row) => ({
          row,
          operation,
        })),
      );
}

/** How many moves the plan has. It is the same number in both orders. */
export const movesOf = (plan: Plan): number => jobsOf(plan, "by row").length;
/** The largest number of moves that a person can get: with the first condition and a sort. */
export const MOST = 12;
/** Where the clock of the person stands first. Here, the two orders have done different things, also without a sort. */
export const FIRST = 6;

/** The moves that give an answer. A sort gives all answers when it has taken the last row. */
export function answersAt(plan: Plan, order: Order): readonly number[] {
  const jobs = jobsOf(plan, order);
  return passing(plan).map((row) =>
    plan.sort
      ? jobs.length
      : jobs.findIndex((job) => job.row === row && job.operation === "join") + 1,
  );
}

/** The answer of the plan: its rows, in the order in which they come out. */
export function answerOf(plan: Plan): readonly number[] {
  const rows = passing(plan);
  const codeOf = (row: number): string => FLIES[row]?.code ?? "";
  return plan.sort ? rows.toSorted((a, b) => (codeOf(a) < codeOf(b) ? -1 : 1)) : rows;
}
