/**
 * The relational algebra of the scene, on the example database in
 * `src/math/examples/flights.ts`.
 *
 * Pure: no graphics, no DOM.
 */
import {
  BASE_OSLO,
  type Database,
  fliesRelation,
  ID_MATCH,
  NAMES,
  pilotRelation,
} from "../../../math/examples/flights";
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
  select,
  type Tuple,
} from "../../../math/relation";

export * from "../../../math/examples/flights";

/** The third condition that the scene uses as a building block. The others are `ID_MATCH` and `BASE_OSLO`. */
export const FRI = "Fri";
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
