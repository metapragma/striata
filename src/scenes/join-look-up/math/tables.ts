/** The two tables of the scene, and their join. The data is our own. */

export interface Pilot {
  readonly name: string;
  readonly base: string;
  readonly hours: number;
  readonly id: number;
}

export interface Flight {
  /** The id of its pilot. */
  readonly id: number;
  readonly code: string;
  readonly day: keyof typeof DAYS;
}

/** A row of the join: a flight, and the pilot with the same id. */
export interface JoinRow {
  readonly pilot: Pilot;
  readonly flight: Flight;
}

/** The table has short names, and a sentence has the full names. */
export const DAYS = { Mon: "Monday", Tue: "Tuesday", Fri: "Friday" } as const;

export const PILOTS: readonly Pilot[] = [
  { name: "Ada", base: "Oslo", hours: 5200, id: 10 },
  { name: "Bo", base: "Lima", hours: 3100, id: 20 },
  { name: "Chen", base: "Lima", hours: 2800, id: 30 },
  { name: "Dara", base: "Oslo", hours: 4400, id: 40 },
  { name: "Eli", base: "Kyiv", hours: 6100, id: 50 },
];

export const FLIGHTS: readonly Flight[] = [
  { id: 10, code: "OS1", day: "Mon" },
  { id: 10, code: "OS2", day: "Fri" },
  { id: 20, code: "LM7", day: "Mon" },
  { id: 40, code: "OS1", day: "Fri" },
  { id: 50, code: "KV3", day: "Tue" },
  { id: 50, code: "KV4", day: "Fri" },
];

/** The look-up: for each flight, the index of the pilot with its id. */
export const PARTNERS: readonly number[] = FLIGHTS.map((flight) =>
  PILOTS.findIndex((pilot) => pilot.id === flight.id),
);

/** The other direction: for each pilot, the indexes of the flights. */
export const FLIGHTS_OF: readonly (readonly number[])[] = PILOTS.map((_, i) =>
  [...PARTNERS.keys()].filter((j) => PARTNERS[j] === i),
);

/** The join: one look-up for each flight. */
export const JOIN: readonly JoinRow[] = FLIGHTS.flatMap((flight, j) => {
  const pilot = PILOTS[PARTNERS[j] ?? -1];
  return pilot === undefined ? [] : [{ pilot, flight }];
});
