/**
 * The example database of the scenes about relational algebra: pilots and
 * flights. All these scenes use the same tuples, so a person knows them again.
 *
 * The data is our own. It is not from a book. Pure: no graphics, no DOM.
 */
import { attribute, type Condition, compare, constant, type Relation, relation } from "../relation";

export interface Pilot {
  readonly id: number;
  readonly name: string;
  readonly base: string;
  readonly hours: number;
}

/** A row of flies. `id` is the id of the pilot of the flight. */
export interface Flight {
  readonly id: number;
  readonly code: string;
  readonly day: string;
}

export const PILOT_ATTRIBUTES = ["id", "name", "base", "hours"] as const;
export const FLIES_ATTRIBUTES = ["id", "code", "day"] as const;
/** The names of the two relations. The product uses them for the attribute that both have. */
export const NAMES = ["pilot", "flies"] as const;

/** Sorted by id. The order has no meaning: it only puts the kept cells near the diagonal. */
export const PILOTS: readonly Pilot[] = [
  { id: 10, name: "Ada", base: "Oslo", hours: 5200 },
  { id: 20, name: "Bo", base: "Lima", hours: 3100 },
  { id: 30, name: "Chen", base: "Lima", hours: 2800 },
  { id: 40, name: "Dara", base: "Oslo", hours: 4400 },
  { id: 50, name: "Eli", base: "Kyiv", hours: 6100 },
];

export const FLIGHTS: readonly Flight[] = [
  { id: 10, code: "OS1", day: "Mon" },
  { id: 10, code: "OS2", day: "Fri" },
  { id: 20, code: "LM7", day: "Mon" },
  { id: 40, code: "OS1", day: "Fri" },
  { id: 50, code: "KV3", day: "Tue" },
  { id: 50, code: "KV4", day: "Fri" },
];

/** A pilot that the person can add. This pilot has no row in flies. */
export const EXTRA_PILOT: Pilot = { id: 60, name: "Fay", base: "Kyiv", hours: 1900 };
/** A row of flies that the person can add. It gives a flight to Chen. */
export const EXTRA_FLIGHT: Flight = { id: 30, code: "LM9", day: "Tue" };
/** The row of flies that the person can remove. It is the only flight of Bo. */
export const REMOVABLE_FLIGHT_CODE = "LM7";

/**
 * Every pilot and every row of flies that the data can have, in a fixed
 * order. The index in this list is the slot of the tuple. A slot names the
 * same tuple for each choice of the changes below. So the scene can point at
 * a tuple while the person changes the data.
 */
export const PILOT_SLOTS: readonly Pilot[] = [...PILOTS, EXTRA_PILOT];
export const FLIGHT_SLOTS: readonly Flight[] = [...FLIGHTS, EXTRA_FLIGHT];

/** The changes to the data that the person can make. Each keeps the ids of pilot unique, and each flies.id the id of a pilot. */
export interface Edits {
  readonly extraPilot: boolean;
  readonly extraFlight: boolean;
  readonly removeFlight: boolean;
}

export interface Database {
  /** Sorted by id. */
  readonly pilots: readonly Pilot[];
  /** Sorted by id. Rows with the same id keep the order of the list above. */
  readonly flights: readonly Flight[];
}

export function database(edits: Edits): Database {
  const pilots = edits.extraPilot ? [...PILOTS, EXTRA_PILOT] : [...PILOTS];
  const kept = FLIGHTS.filter(
    (flight) => !(edits.removeFlight && flight.code === REMOVABLE_FLIGHT_CODE),
  );
  const flights = edits.extraFlight ? [...kept, EXTRA_FLIGHT] : kept;
  // Array.prototype.sort is stable, so rows with the same id keep their order.
  return {
    pilots: pilots.sort((a, b) => a.id - b.id),
    flights: flights.sort((a, b) => a.id - b.id),
  };
}

export function pilotRelation(pilots: readonly Pilot[]): Relation {
  return relation(
    PILOT_ATTRIBUTES,
    pilots.map((pilot) => [pilot.id, pilot.name, pilot.base, pilot.hours]),
  );
}

export function fliesRelation(flights: readonly Flight[]): Relation {
  return relation(
    FLIES_ATTRIBUTES,
    flights.map((flight) => [flight.id, flight.code, flight.day]),
  );
}

/** The condition of the join of the two tables: each row of flies names its pilot. */
export const ID_MATCH: Condition = compare(attribute("pilot.id"), "=", attribute("flies.id"));

/** A condition that reads only the table pilot. */
export const OSLO = "Oslo";
export const BASE_OSLO: Condition = compare(attribute("base"), "=", constant(OSLO));
