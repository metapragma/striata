/**
 * The example of the scenes about normalization: one table with the pilots and
 * their flights. A pilot has one row for each flight. The data is our own.
 *
 * Pure: no graphics, no DOM.
 */

export interface Pilot {
  readonly name: string;
  readonly base: string;
  readonly id: number;
}

export interface Flight {
  readonly code: string;
  readonly day: "Mon" | "Tue" | "Fri";
}

export interface TableRow extends Pilot, Flight {}

/** A column of the pilots. The table can be cut at each of them. */
export type PilotColumn = keyof Pilot;
export type AnyColumn = keyof TableRow;

/** The rule of the data: two pilots never have the same id. No other column of the pilots has such a rule. */
export const RULE: PilotColumn = "id";

const ADA: Pilot = { name: "Ada", base: "Oslo", id: 10 };
const BO: Pilot = { name: "Bo", base: "Lima", id: 20 };
const DARA: Pilot = { name: "Dara", base: "Oslo", id: 40 };
const ELI: Pilot = { name: "Eli", base: "Kyiv", id: 50 };

export const TABLE: readonly TableRow[] = [
  { ...ADA, code: "OS1", day: "Mon" },
  { ...ADA, code: "OS2", day: "Fri" },
  { ...BO, code: "LM7", day: "Mon" },
  { ...BO, code: "OS1", day: "Tue" },
  { ...DARA, code: "OS1", day: "Fri" },
  { ...ELI, code: "KV3", day: "Tue" },
  { ...ELI, code: "KV4", day: "Fri" },
];

/** A pilot without a flight. So the table has no row for this pilot. */
export const CHEN: Pilot = { name: "Chen", base: "Lima", id: 30 };

/** The pilots of the table, each of them one time. */
export const PILOTS: readonly Pilot[] = [ADA, BO, DARA, ELI];

/** For each pilot, the indexes of the rows of the table. */
export const ROWS_OF: readonly (readonly number[])[] = PILOTS.map(({ id }) =>
  [...TABLE.keys()].filter((j) => TABLE[j]?.id === id),
);

/** A flight and a pilot that have the same value in the column at the cut. */
export interface Pair {
  /** The index of the flight. It is the index of its row in the table. */
  readonly flight: number;
  /** The index of the pilot. */
  readonly pilot: number;
  /** False: the table did not have this row. */
  readonly isTrue: boolean;
}

/**
 * Cuts the table at a column of the pilots, and joins the two parts again. One
 * part has the pilots. The other part has the flights with the value of this
 * column. The result has one row for each pair with an equal value.
 */
export function joinAfterCutAt(column: PilotColumn): readonly Pair[] {
  return TABLE.flatMap((row, flight) =>
    PILOTS.flatMap((pilot, i) =>
      pilot[column] === row[column] ? [{ flight, pilot: i, isTrue: pilot.id === row.id }] : [],
    ),
  );
}
