/** The two tables of the scene, and its two queries. The data is our own. */

export interface Pilot {
  readonly id: number;
  readonly name: string;
}

export interface Flight {
  /** The id of the pilot who flies it. */
  readonly id: number;
  readonly code: string;
  readonly day: string;
}

export const PILOTS: readonly Pilot[] = [
  { id: 10, name: "Ada" },
  { id: 20, name: "Bo" },
  { id: 30, name: "Chen" },
  { id: 40, name: "Dara" },
  { id: 50, name: "Eli" },
];

export const FLIES: readonly Flight[] = [
  { id: 10, code: "OS1", day: "Mon" },
  { id: 10, code: "OS2", day: "Fri" },
  { id: 20, code: "LM7", day: "Mon" },
  { id: 40, code: "OS1", day: "Fri" },
  { id: 50, code: "KV3", day: "Tue" },
  { id: 50, code: "KV4", day: "Fri" },
];

/** The question is about the flights with this code. */
export const CODE = "OS1";
/** What a filter can say about one row. */
export const isAsked = ({ code }: Flight): boolean => code === CODE;

/** The place of the pilot of a flight, in the list of the pilots. */
export const pilotOf = ({ id }: Flight): number => PILOTS.findIndex((pilot) => pilot.id === id);

/** The pilots who have at least one of these flights, one time each, in the order of the table. */
const pilotsWith = (flies: readonly Flight[]): readonly number[] =>
  [...PILOTS.keys()].filter((i) => flies.some((flight) => pilotOf(flight) === i));

/** The usual error: keep each row with another code, and take its pilot. */
export const otherCode = (flies: readonly Flight[]): readonly number[] =>
  pilotsWith(flies.filter((flight) => !isAsked(flight)));

/** The pilots who flew it, and all others: these never did. */
export const didFly = (flies: readonly Flight[]): readonly number[] =>
  pilotsWith(flies.filter(isAsked));
export function neverFlew(flies: readonly Flight[]): readonly number[] {
  const did = didFly(flies);
  return [...PILOTS.keys()].filter((i) => !did.includes(i));
}

/** The names of some pilots, as one text. */
export const namesOf = (pilots: readonly number[]): string =>
  pilots.map((i) => PILOTS[i]?.name ?? "").join(", ");
