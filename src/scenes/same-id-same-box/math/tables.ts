/** The two tables of the scene, in the order in which they are read. The data is our own. */

export interface Pilot {
  readonly name: string;
  readonly id: number;
}

export interface Flight {
  /** The id of its pilot. */
  readonly id: number;
  readonly code: string;
  readonly day: string;
}

export const PILOTS: readonly Pilot[] = [
  { name: "Dara", id: 40 },
  { name: "Eli", id: 50 },
  { name: "Ada", id: 10 },
  { name: "Finn", id: 60 },
  { name: "Bo", id: 20 },
  { name: "Chen", id: 30 },
];

export const FLIGHTS: readonly Flight[] = [
  { id: 10, code: "OS1", day: "Mon" },
  { id: 60, code: "LM8", day: "Thu" },
  { id: 20, code: "LM7", day: "Mon" },
  { id: 10, code: "OS2", day: "Tue" },
  { id: 50, code: "KV3", day: "Tue" },
  { id: 10, code: "OS1", day: "Wed" },
  { id: 50, code: "KV4", day: "Fri" },
  { id: 10, code: "OS2", day: "Fri" },
  { id: 40, code: "OS1", day: "Fri" },
];

/** The memory has room for this count of pilots. */
export const MEMORY = 2;
/** The pilot with the most flights. */
export const BUSY = 10;

/** The keys of the rows in the picture. */
export const pilotKey = (i: number): string => `pilot ${i}`;
export const flightKey = (j: number): string => `flight ${j}`;
export const PILOT_KEYS = PILOTS.map((_, i) => pilotKey(i));
export const FLIGHT_KEYS = FLIGHTS.map((_, j) => flightKey(j));

export const isPilot = (key: string): boolean => PILOT_KEYS.includes(key);

/** The id of each row, by its key. */
const IDS: ReadonlyMap<string, number> = new Map([
  ...PILOTS.map(({ id }, i) => [pilotKey(i), id] as const),
  ...FLIGHTS.map(({ id }, j) => [flightKey(j), id] as const),
]);
export const idOf = (key: string): number | undefined => IDS.get(key);
export const keysWith = (keys: readonly string[], id: number): readonly string[] =>
  keys.filter((key) => idOf(key) === id);
