/**
 * The example database of the scene and the relational algebra on it.
 *
 * The data is our own. It is not from the book. Pure: no graphics, no DOM.
 */
import {
  and,
  attribute,
  type Condition,
  compare,
  constant,
  holds,
  not,
  or,
  product,
  project,
  type Relation,
  relation,
  select,
  type Tuple,
} from "../../../math/relation";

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

/** The three conditions that the scene uses as building blocks. */
export const ID_MATCH: Condition = compare(attribute("pilot.id"), "=", attribute("flies.id"));
export const OSLO = "Oslo";
export const FRI = "Fri";
export const BASE_OSLO: Condition = compare(attribute("base"), "=", constant(OSLO));
export const DAY_FRI: Condition = compare(attribute("day"), "=", constant(FRI));

/** Which building blocks the condition θ has, and how they are combined. */
export interface Recipe {
  readonly idMatch: boolean;
  readonly baseOslo: boolean;
  readonly dayFri: boolean;
  /** False: all parts must pass (∧). True: one part is enough (∨). */
  readonly any: boolean;
  /** True: ¬ in front of the whole condition. */
  readonly negate: boolean;
}

/** The condition θ of a recipe. Null if the recipe has no part: then there is no selection. */
export function conditionOf(recipe: Recipe): Condition | null {
  const parts: Condition[] = [];
  if (recipe.idMatch) {
    parts.push(ID_MATCH);
  }
  if (recipe.baseOslo) {
    parts.push(BASE_OSLO);
  }
  if (recipe.dayFri) {
    parts.push(DAY_FRI);
  }
  if (parts.length === 0) {
    return null;
  }
  const [first] = parts;
  const body =
    parts.length === 1 && first !== undefined ? first : recipe.any ? or(...parts) : and(...parts);
  return recipe.negate ? not(body) : body;
}

/** Which attributes the result table keeps. */
export type Projection = "all" | "without-flies-id" | "pilot-only";

const PROJECTED: Readonly<Record<Exclude<Projection, "all">, readonly string[]>> = {
  "without-flies-id": ["pilot.id", "name", "base", "hours", "code", "day"],
  "pilot-only": ["pilot.id", "name", "base", "hours"],
};

export interface Algebra {
  readonly pilot: Relation;
  readonly flies: Relation;
  /** pilot × flies. Tuple i · |flies| + j is pilot i followed by flies row j. */
  readonly product: Relation;
  /** kept[i][j]: the pair of pilot i and flies row j passes θ. All true if there is no θ. */
  readonly kept: readonly (readonly boolean[])[];
  /** σ_θ(pilot × flies), which is the join. The product itself if there is no θ. */
  readonly selected: Relation;
  /** The result table: the selection, or a projection of it. */
  readonly result: Relation;
  /**
   * For each tuple of the result, the cell [i, j] that it comes from. After a
   * projection, some cells can give the same tuple: this is the first of them.
   */
  readonly sources: readonly (readonly [i: number, j: number])[];
}

/** Calculates the product, the selection and the result table with the operators of `src/math/relation.ts`. */
export function algebra(db: Database, theta: Condition | null, projection: Projection): Algebra {
  const pilot = pilotRelation(db.pilots);
  const flies = fliesRelation(db.flights);
  const pairs = product(pilot, flies, NAMES);
  const width = flies.tuples.length;

  const passes = (tuple: Tuple | undefined): boolean =>
    tuple !== undefined && (theta === null || holds(theta, pairs.attributes, tuple));
  const kept = pilot.tuples.map((_, i) =>
    flies.tuples.map((_, j) => passes(pairs.tuples[i * width + j])),
  );

  const selected = theta === null ? pairs : select(pairs, theta);
  const result = projection === "all" ? selected : project(selected, PROJECTED[projection]);

  // The cell of each tuple of the result. A projection of the tuple of a cell names its tuple.
  const columns = result.attributes.map((name) => pairs.attributes.indexOf(name));
  const sources = result.tuples.map((wanted): readonly [number, number] => {
    for (let i = 0; i < kept.length; i += 1) {
      for (let j = 0; j < width; j += 1) {
        const tuple = pairs.tuples[i * width + j];
        if (
          kept[i]?.[j] === true &&
          tuple !== undefined &&
          columns.every((column, at) => tuple[column] === wanted[at])
        ) {
          return [i, j];
        }
      }
    }
    throw new Error("A tuple of the result has no cell in the product.");
  });

  return { pilot, flies, product: pairs, kept, selected, result, sources };
}

/**
 * The pairs [pilot, flight] with the same id, for large data. It gives the
 * same pairs as the join on pilot.id = flies.id, but it does not make the
 * product first. The ids of the pilots must be unique. An id that is not a
 * number (NaN) is equal to no id, as in the comparison of the join.
 */
export function matchingPairs(
  pilotIds: readonly number[],
  flightIds: readonly number[],
): readonly (readonly [i: number, j: number])[] {
  const pilotOf = new Map<number, number>();
  pilotIds.forEach((id, i) => {
    if (Number.isNaN(id)) {
      return;
    }
    if (pilotOf.has(id)) {
      throw new Error(`Two pilots have the id ${id}.`);
    }
    pilotOf.set(id, i);
  });
  const pairs: (readonly [number, number])[] = [];
  flightIds.forEach((id, j) => {
    // A Map finds NaN with NaN, but NaN = NaN is false.
    const i = Number.isNaN(id) ? undefined : pilotOf.get(id);
    if (i !== undefined) {
      pairs.push([i, j]);
    }
  });
  return pairs;
}

/** The sizes of the large example. The ratio is the ratio of the small one: 5 to 6. */
export const LARGE = { pilots: 1000, flights: 1200 } as const;

/**
 * The ids of the large example. Pilot i has the id i + 1. Flight j has the id
 * of pilot ⌊j · pilots / flights⌋, so every flight names one pilot that exists.
 */
export function largeIds(
  pilots: number,
  flights: number,
): { readonly pilotIds: readonly number[]; readonly flightIds: readonly number[] } {
  const pilotIds = Array.from({ length: pilots }, (_, i) => i + 1);
  const flightIds = Array.from(
    { length: flights },
    (_, j) => Math.floor((j * pilots) / flights) + 1,
  );
  return { pilotIds, flightIds };
}
