/** The table of the scene. It has the rows of the scene "Group: one row for each id". The data is our own. */

export interface Flight {
  /** The id of the pilot who flies it. */
  readonly id: number;
  readonly code: string;
  readonly day: "Mon" | "Tue" | "Fri";
  readonly hours: number;
}

/** The rows in the order of the days. */
export const FLIES = [
  { id: 10, code: "OS1", day: "Mon", hours: 3 },
  { id: 20, code: "LM7", day: "Mon", hours: 4 },
  { id: 50, code: "KV3", day: "Tue", hours: 6 },
  { id: 10, code: "OS2", day: "Fri", hours: 5 },
  { id: 40, code: "OS1", day: "Fri", hours: 3 },
  { id: 50, code: "KV4", day: "Fri", hours: 3 },
] as const satisfies readonly Flight[];

export const COLUMNS = ["id", "code", "day", "hours"] as const satisfies readonly (keyof Flight)[];
/** The days of the table, in their order in the week. */
export const DAYS = ["Mon", "Tue", "Fri"] as const satisfies readonly Flight["day"][];
