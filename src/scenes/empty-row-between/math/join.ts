/**
 * The two tables, and a left join with one condition more. The join has three stations: "on" makes the
 * pairs, "left" adds each pilot without a pair, and "where" tests the rows. The condition stands in
 * the first station or in the last one.
 */

export interface Pilot {
  readonly name: string;
  readonly base: string;
  readonly id: number;
}
export interface Flight {
  readonly id: number;
  readonly code: string;
  readonly day: string;
}

/** The same tables as in the join scene. */
export const PILOTS: readonly Pilot[] = [
  { name: "Ada", base: "Oslo", id: 10 },
  { name: "Bo", base: "Lima", id: 20 },
  { name: "Chen", base: "Lima", id: 30 },
  { name: "Dara", base: "Oslo", id: 40 },
  { name: "Eli", base: "Kyiv", id: 50 },
];
export const FLIGHTS: readonly Flight[] = [
  { id: 10, code: "OS1", day: "Mon" },
  { id: 10, code: "OS2", day: "Fri" },
  { id: 20, code: "LM7", day: "Mon" },
  { id: 40, code: "OS1", day: "Fri" },
  { id: 50, code: "KV3", day: "Tue" },
  { id: 50, code: "KV4", day: "Fri" },
];

export type Says = "yes" | "no" | "unknown";
const said = (is: boolean): Says => (is ? "yes" : "no");

export interface Condition {
  readonly words: string;
  /** The column that it reads. */
  readonly column: "base" | "day";
  /** The answer for a row. An empty row has no flight. */
  readonly test: (pilot: Pilot, flight: Flight | null) => Says;
}
export const CONDITIONS: readonly Condition[] = [
  {
    words: "day = Mon",
    column: "day",
    test: (_, flight) => (flight === null ? "unknown" : said(flight.day === "Mon")),
  },
  { words: "day is null", column: "day", test: (_, flight) => said(flight === null) },
  { words: "base = Oslo", column: "base", test: ({ base }) => said(base === "Oslo") },
];

/** The two stations that can have the condition. */
export const PLACES = ["on", "where"] as const;
export type PlaceId = (typeof PLACES)[number];

/**
 * A place for a row in the picture: a pilot, and one flight of this pilot. A pilot without a flight
 * has one place too. An empty row stands at the first place of its pilot.
 */
export interface Slot {
  readonly key: string;
  readonly pilot: Pilot;
  readonly flight: Flight | null;
  /** True: the first place of this pilot. */
  readonly first: boolean;
}
export const SLOTS: readonly Slot[] = PILOTS.flatMap((pilot): readonly Slot[] => {
  const own = FLIGHTS.filter(({ id }) => id === pilot.id);
  return own.length === 0
    ? [{ key: pilot.name, pilot, flight: null, first: true }]
    : own.map((flight, i) => ({
        key: `${pilot.name} ${flight.code}`,
        pilot,
        flight,
        first: i === 0,
      }));
});

/** What stands at a place after the three stations. */
export interface Result {
  /** "pair": a pilot with a flight. "empty": a pilot with empty cells. "none": no row. */
  readonly row: "pair" | "empty" | "none";
  /** What "where" says about the row. Without a condition there, it is null. */
  readonly says: Says | null;
}

/** The rows of the join, place by place. `condition`: null for the join without a condition more. */
export function resultOf(condition: Condition | null, place: PlaceId): readonly Result[] {
  const inOn = place === "on" ? condition : null;
  const inWhere = place === "where" ? condition : null;
  const passes = ({ pilot, flight }: Slot): boolean =>
    flight !== null && (inOn === null || inOn.test(pilot, flight) === "yes");
  const withPair = new Set(SLOTS.filter(passes).map(({ pilot }) => pilot.name));
  return SLOTS.map((slot): Result => {
    const { pilot, flight, first } = slot;
    const row = passes(slot) ? "pair" : first && !withPair.has(pilot.name) ? "empty" : "none";
    if (row === "none") {
      return { row, says: null };
    }
    return { row, says: inWhere?.test(pilot, row === "pair" ? flight : null) ?? null };
  });
}

/** A row is in the answer if "where" does not refuse it. */
export const isIn = ({ row, says }: Result): boolean =>
  row !== "none" && (says === null || says === "yes");
export const rowsIn = (results: readonly Result[]): number => results.filter(isIn).length;
/** The names in the answer, each one time. */
export const namesIn = (results: readonly Result[]): readonly string[] =>
  PILOTS.map(({ name }) => name).filter((name) =>
    results.some((result, i) => isIn(result) && SLOTS[i]?.pilot.name === name),
  );
