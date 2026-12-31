/** The two tables of the scene, and the results of its queries. The data is our own. */

export interface Pilot {
  readonly id: number;
  readonly name: string;
  readonly base: string;
}

export type Day = "Mon" | "Tue" | "Fri";

export interface Flight {
  /** The id of the pilot who flies it. */
  readonly id: number;
  readonly code: string;
  readonly day: Day;
}

export const PILOTS: readonly Pilot[] = [
  { id: 10, name: "Ada", base: "Oslo" },
  { id: 20, name: "Bo", base: "Lima" },
  { id: 40, name: "Dara", base: "Oslo" },
  { id: 50, name: "Eli", base: "Kyiv" },
];

/** Each flight, and the day to which a click moves it. A code and a day are a key: two flights never have both. */
const DAYS: readonly (Flight & { readonly other: Day })[] = [
  { id: 10, code: "OS1", day: "Mon", other: "Tue" },
  { id: 10, code: "OS2", day: "Fri", other: "Mon" },
  { id: 20, code: "LM7", day: "Mon", other: "Fri" },
  { id: 40, code: "OS1", day: "Fri", other: "Tue" },
  { id: 50, code: "KV3", day: "Tue", other: "Fri" },
  { id: 50, code: "KV4", day: "Fri", other: "Mon" },
];

/** The flights, with another day for the flight `change`, from 1. 0: no change. */
export const fliesWith = (change: number): readonly Flight[] =>
  DAYS.map(({ id, code, day, other }, j) => ({ id, code, day: change === j + 1 ? other : day }));

/** The two filters of the scene. The first one reads only a pilot, and the second one only a flight. */
export const isOslo = ({ base }: Pilot): boolean => base === "Oslo";
export const isFriday = ({ day }: Flight): boolean => day === "Fri";
/** Does this pilot have a flight on a Friday? */
export const fliesOnFriday = (pilot: Pilot, flies: readonly Flight[]): boolean =>
  flies.some((flight) => flight.id === pilot.id && isFriday(flight));

/** When the filter comes: after the join, or before it. */
export type Order = "last" | "first";

/** What a query makes: the pairs that it tests, and the rows of its result. */
export interface Result {
  readonly pairs: number;
  readonly rows: number;
}

/** A row of a join: a pilot and a flight, or, in a left join, a pilot without a flight. */
type Joined = readonly [Pilot, Flight | null];

const join = (pilots: readonly Pilot[], flies: readonly Flight[]): readonly Joined[] =>
  pilots.flatMap((pilot) =>
    flies.filter(({ id }) => id === pilot.id).map((flight): Joined => [pilot, flight]),
  );
const leftJoin = (pilots: readonly Pilot[], flies: readonly Flight[]): readonly Joined[] => [
  ...join(pilots, flies),
  ...pilots
    .filter((pilot) => flies.every(({ id }) => id !== pilot.id))
    .map((pilot): Joined => [pilot, null]),
];

/** The two queries of the scene, each with its filter. */
export type Filter = "Oslo" | "Friday";

/**
 * A left join, and only the rows that pass the filter. For the filter "Oslo", a join
 * gives the same, because each pilot has a flight.
 */
export function resultOf(filter: Filter, order: Order, flies: readonly Flight[]): Result {
  const early = order === "first";
  const pilots = early && filter === "Oslo" ? PILOTS.filter(isOslo) : PILOTS;
  const some = early && filter === "Friday" ? flies.filter(isFriday) : flies;
  // An empty place is not a Friday. But a filter that is done already does not see it.
  const passes = ([pilot, flight]: Joined): boolean =>
    early || (filter === "Oslo" ? isOslo(pilot) : flight !== null && isFriday(flight));
  return {
    pairs: pilots.length * some.length,
    rows: leftJoin(pilots, some).filter(passes).length,
  };
}
