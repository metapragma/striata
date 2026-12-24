import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { and, attribute, type Condition, compare, constant, not, or } from "../../../math/relation";
import {
  algebra,
  conditionOf,
  type Database,
  database,
  type Edits,
  type Flight,
  LARGE,
  largeIds,
  matchingPairs,
  type Pilot,
  type Projection,
  type Recipe,
} from "./data";

// The data of the specification, written here a second time.
const SPEC_PILOTS: readonly Pilot[] = [
  { id: 10, name: "Ada", base: "Oslo", hours: 5200 },
  { id: 20, name: "Bo", base: "Lima", hours: 3100 },
  { id: 30, name: "Chen", base: "Lima", hours: 2800 },
  { id: 40, name: "Dara", base: "Oslo", hours: 4400 },
  { id: 50, name: "Eli", base: "Kyiv", hours: 6100 },
];
const SPEC_FLIES: readonly Flight[] = [
  { id: 10, code: "OS1", day: "Mon" },
  { id: 10, code: "OS2", day: "Fri" },
  { id: 20, code: "LM7", day: "Mon" },
  { id: 40, code: "OS1", day: "Fri" },
  { id: 50, code: "KV3", day: "Tue" },
  { id: 50, code: "KV4", day: "Fri" },
];
const FAY: Pilot = { id: 60, name: "Fay", base: "Kyiv", hours: 1900 };
const ROW_FOR_CHEN: Flight = { id: 30, code: "LM9", day: "Tue" };

const NO_EDITS: Edits = { extraPilot: false, extraFlight: false, removeFlight: false };
const NO_PARTS: Recipe = {
  idMatch: false,
  baseOslo: false,
  dayFri: false,
  any: false,
  negate: false,
};
const PROJECTIONS: readonly Projection[] = ["all", "without-flies-id", "pilot-only"];
const PRODUCT_ATTRIBUTES = ["pilot.id", "name", "base", "hours", "flies.id", "code", "day"];
const WITHOUT_FLIES_ID = ["pilot.id", "name", "base", "hours", "code", "day"];
const PILOT_ONLY = ["pilot.id", "name", "base", "hours"];

const BOTH = [false, true] as const;

/** The 8 combinations of the three changes. */
function allEdits(): Edits[] {
  const list: Edits[] = [];
  for (const extraPilot of BOTH) {
    for (const extraFlight of BOTH) {
      for (const removeFlight of BOTH) {
        list.push({ extraPilot, extraFlight, removeFlight });
      }
    }
  }
  return list;
}

/** The 32 combinations of the three parts, and/or, and not. */
function allRecipes(): Recipe[] {
  const list: Recipe[] = [];
  for (const idMatch of BOTH) {
    for (const baseOslo of BOTH) {
      for (const dayFri of BOTH) {
        for (const any of BOTH) {
          for (const negate of BOTH) {
            list.push({ idMatch, baseOslo, dayFri, any, negate });
          }
        }
      }
    }
  }
  return list;
}

function nameOf(edits: Edits, recipe?: Recipe, projection?: Projection): string {
  return JSON.stringify({ edits, recipe, projection });
}

/** The pilots that the specification gives for these changes, in no fixed order. */
function expectedPilots(edits: Edits): Pilot[] {
  return edits.extraPilot ? [...SPEC_PILOTS, FAY] : [...SPEC_PILOTS];
}

/** The rows of flies that the specification gives for these changes, in no fixed order. */
function expectedFlies(edits: Edits): Flight[] {
  const rows = SPEC_FLIES.filter((row) => !(edits.removeFlight && row.code === "LM7"));
  return edits.extraFlight ? [...rows, ROW_FOR_CHEN] : rows;
}

function sortedTexts(rows: readonly unknown[]): string[] {
  return rows.map((row) => JSON.stringify(row)).sort();
}

/** The answer of the condition for one pair, calculated from the two objects. */
function passes(recipe: Recipe, pilot: Pilot, flight: Flight): boolean {
  const answers: boolean[] = [];
  if (recipe.idMatch) {
    answers.push(pilot.id === flight.id);
  }
  if (recipe.baseOslo) {
    answers.push(pilot.base === "Oslo");
  }
  if (recipe.dayFri) {
    answers.push(flight.day === "Fri");
  }
  if (answers.length === 0) {
    // No part: there is no selection.
    return true;
  }
  let all = true;
  let one = false;
  for (const answer of answers) {
    all = all && answer;
    one = one || answer;
  }
  const body = recipe.any ? one : all;
  return recipe.negate ? !body : body;
}

/** The condition of a recipe, built here with the constructors of the shared mathematics. */
function thetaOf(recipe: Recipe): Condition | null {
  const parts: Condition[] = [];
  if (recipe.idMatch) {
    parts.push(compare(attribute("pilot.id"), "=", attribute("flies.id")));
  }
  if (recipe.baseOslo) {
    parts.push(compare(attribute("base"), "=", constant("Oslo")));
  }
  if (recipe.dayFri) {
    parts.push(compare(attribute("day"), "=", constant("Fri")));
  }
  if (parts.length === 0) {
    return null;
  }
  const body = recipe.any ? or(...parts) : and(...parts);
  return recipe.negate ? not(body) : body;
}

/** The 7 values of a cell, by the name of the attribute. */
function valuesOf(pilot: Pilot, flight: Flight): Readonly<Record<string, number | string>> {
  return {
    "pilot.id": pilot.id,
    name: pilot.name,
    base: pilot.base,
    hours: pilot.hours,
    "flies.id": flight.id,
    code: flight.code,
    day: flight.day,
  };
}

function expectedAttributes(projection: Projection): string[] {
  if (projection === "all") {
    return PRODUCT_ATTRIBUTES;
  }
  return projection === "without-flies-id" ? WITHOUT_FLIES_ID : PILOT_ONLY;
}

/** How many pairs pass the condition, counted with plain loops. */
function countKept(db: Database, recipe: Recipe): number {
  let count = 0;
  for (const pilot of db.pilots) {
    for (const flight of db.flights) {
      if (passes(recipe, pilot, flight)) {
        count += 1;
      }
    }
  }
  return count;
}

/** Checks every part of the result of algebra against plain loops over the database. */
function expectAlgebra(db: Database, recipe: Recipe, projection: Projection, name: string): void {
  const result = algebra(db, thetaOf(recipe), projection);
  const columns = db.pilots.length;
  const rows = db.flights.length;

  // The product.
  expect(result.product.attributes, name).toEqual(PRODUCT_ATTRIBUTES);
  expect(result.product.tuples, name).toHaveLength(columns * rows);
  db.pilots.forEach((pilot, i) => {
    db.flights.forEach((flight, j) => {
      expect(result.product.tuples[i * rows + j], name).toEqual([
        pilot.id,
        pilot.name,
        pilot.base,
        pilot.hours,
        flight.id,
        flight.code,
        flight.day,
      ]);
    });
  });

  // The cells that pass.
  expect(result.kept, name).toHaveLength(columns);
  const keptTuples: string[] = [];
  const projected = new Set<string>();
  db.pilots.forEach((pilot, i) => {
    expect(result.kept[i], name).toHaveLength(rows);
    db.flights.forEach((flight, j) => {
      const expected = passes(recipe, pilot, flight);
      expect(result.kept[i]?.[j], `${name} cell ${i},${j}`).toBe(expected);
      if (expected) {
        const values = valuesOf(pilot, flight);
        keptTuples.push(JSON.stringify(PRODUCT_ATTRIBUTES.map((attr) => values[attr])));
        projected.add(JSON.stringify(result.result.attributes.map((attr) => values[attr])));
      }
    });
  });

  // The selection has exactly the tuples of the cells that pass.
  expect(result.selected.attributes, name).toEqual(PRODUCT_ATTRIBUTES);
  expect(sortedTexts(result.selected.tuples), name).toEqual([...keptTuples].sort());

  // The result table: the selection or its projection, without equal tuples.
  expect([...result.result.attributes].sort(), name).toEqual(
    [...expectedAttributes(projection)].sort(),
  );
  expect(result.result.tuples, name).toHaveLength(projected.size);
  expect(sortedTexts(result.result.tuples), name).toEqual([...projected].sort());

  // Each tuple of the result has a cell that it comes from.
  expect(result.sources, name).toHaveLength(result.result.tuples.length);
  result.sources.forEach(([i, j], at) => {
    const pilot = db.pilots[i];
    const flight = db.flights[j];
    expect(pilot, name).toBeDefined();
    expect(flight, name).toBeDefined();
    if (pilot === undefined || flight === undefined) {
      return;
    }
    expect(passes(recipe, pilot, flight), `${name} source ${i},${j}`).toBe(true);
    expect(result.kept[i]?.[j], `${name} source ${i},${j}`).toBe(true);
    const values = valuesOf(pilot, flight);
    expect(result.result.tuples[at], `${name} source ${i},${j}`).toEqual(
      result.result.attributes.map((attr) => values[attr]),
    );
  });
}

function countTrue(kept: readonly (readonly boolean[])[]): number {
  let count = 0;
  for (const column of kept) {
    for (const cell of column) {
      if (cell) {
        count += 1;
      }
    }
  }
  return count;
}

describe("database", () => {
  it("has the pilots and the rows of the specification, for each of the 8 combinations", () => {
    for (const edits of allEdits()) {
      const db = database(edits);
      expect(sortedTexts(db.pilots), nameOf(edits)).toEqual(sortedTexts(expectedPilots(edits)));
      expect(sortedTexts(db.flights), nameOf(edits)).toEqual(sortedTexts(expectedFlies(edits)));
    }
  });

  it("has the data of the specification if nothing is changed", () => {
    const db = database(NO_EDITS);
    expect(db.pilots).toHaveLength(5);
    expect(db.flights).toHaveLength(6);
    expect(sortedTexts(db.pilots)).toEqual(sortedTexts(SPEC_PILOTS));
    expect(sortedTexts(db.flights)).toEqual(sortedTexts(SPEC_FLIES));
  });

  it("no two pilots have the same id, in each of the 8 combinations", () => {
    for (const edits of allEdits()) {
      const { pilots } = database(edits);
      for (let a = 0; a < pilots.length; a += 1) {
        for (let b = a + 1; b < pilots.length; b += 1) {
          expect(pilots[a]?.id, nameOf(edits)).not.toBe(pilots[b]?.id);
        }
      }
    }
  });

  it("every flies.id is the id of a pilot, in each of the 8 combinations", () => {
    for (const edits of allEdits()) {
      const { pilots, flights } = database(edits);
      for (const flight of flights) {
        let found = 0;
        for (const pilot of pilots) {
          if (pilot.id === flight.id) {
            found += 1;
          }
        }
        expect(found, `${nameOf(edits)} ${flight.code}`).toBe(1);
      }
    }
  });

  it("both lists are sorted by id, in each of the 8 combinations", () => {
    for (const edits of allEdits()) {
      const { pilots, flights } = database(edits);
      for (let i = 1; i < pilots.length; i += 1) {
        expect(pilots[i - 1]?.id, nameOf(edits)).toBeLessThan(pilots[i]?.id ?? Number.NaN);
      }
      for (let j = 1; j < flights.length; j += 1) {
        expect(flights[j - 1]?.id, nameOf(edits)).toBeLessThanOrEqual(flights[j]?.id ?? Number.NaN);
      }
    }
  });
});

describe("algebra", () => {
  it("agrees with plain loops for the 8 databases, the 32 recipes and the 3 projections", () => {
    for (const edits of allEdits()) {
      const db = database(edits);
      for (const recipe of allRecipes()) {
        for (const projection of PROJECTIONS) {
          expectAlgebra(db, recipe, projection, nameOf(edits, recipe, projection));
        }
      }
    }
  });

  // Small databases of any content. The ids of the pilots are different, and so are the codes.
  const flag = fc.boolean();
  const recipe: fc.Arbitrary<Recipe> = fc.record({
    idMatch: flag,
    baseOslo: flag,
    dayFri: flag,
    any: flag,
    negate: flag,
  });
  const id = fc.integer({ min: 1, max: 7 });
  const anyDatabase: fc.Arbitrary<Database> = fc.record({
    pilots: fc.uniqueArray(id, { maxLength: 5 }).chain((ids) =>
      fc.tuple(
        ...ids.map((pilotId) =>
          fc.record({
            id: fc.constant(pilotId),
            name: fc.constantFrom("Ann", "Ben", "Cy"),
            base: fc.constantFrom("Oslo", "Lima", "Kyiv"),
            hours: fc.integer({ min: 0, max: 3 }),
          }),
        ),
      ),
    ),
    flights: fc
      .uniqueArray(fc.constantFrom("A1", "B2", "C3", "D4", "E5", "F6"), { maxLength: 6 })
      .chain((codes) =>
        fc.tuple(
          ...codes.map((code) =>
            fc.record({
              id,
              code: fc.constant(code),
              day: fc.constantFrom("Mon", "Tue", "Fri"),
            }),
          ),
        ),
      ),
  });

  test.prop([anyDatabase, recipe, fc.constantFrom(...PROJECTIONS)])(
    "agrees with plain loops for any small database",
    (db, r, projection) => {
      expectAlgebra(db, r, projection, JSON.stringify({ db, r, projection }));
    },
  );

  it("the product of the example has 30 tuples and 7 attributes", () => {
    const { product } = algebra(database(NO_EDITS), null, "all");
    expect(product.tuples).toHaveLength(30);
    expect(product.attributes).toEqual(PRODUCT_ATTRIBUTES);
  });

  it("without a condition every cell counts as kept and the selection is the product", () => {
    for (const edits of allEdits()) {
      const db = database(edits);
      const result = algebra(db, null, "all");
      expect(countTrue(result.kept), nameOf(edits)).toBe(db.pilots.length * db.flights.length);
      expect(result.selected.tuples, nameOf(edits)).toEqual(result.product.tuples);
      expect(result.result.tuples, nameOf(edits)).toEqual(result.product.tuples);
    }
  });

  it("keeps the known counts of cells for the example", () => {
    const db = database(NO_EDITS);
    const keptFor = (recipe: Partial<Recipe>): number =>
      countTrue(algebra(db, thetaOf({ ...NO_PARTS, ...recipe }), "all").kept);
    expect(keptFor({})).toBe(30);
    expect(keptFor({ idMatch: true })).toBe(6);
    expect(keptFor({ baseOslo: true })).toBe(12);
    expect(keptFor({ dayFri: true })).toBe(15);
    expect(keptFor({ baseOslo: true, dayFri: true })).toBe(6);
    expect(keptFor({ idMatch: true, baseOslo: true })).toBe(3);
    expect(keptFor({ baseOslo: true, dayFri: true, any: true })).toBe(21);
    expect(keptFor({ idMatch: true, negate: true })).toBe(24);
  });

  it("the join on the id keeps one cell in each row of flies", () => {
    const db = database(NO_EDITS);
    const { kept } = algebra(db, thetaOf({ ...NO_PARTS, idMatch: true }), "all");
    db.flights.forEach((_, j) => {
      let inRow = 0;
      db.pilots.forEach((_, i) => {
        if (kept[i]?.[j] === true) {
          inRow += 1;
        }
      });
      expect(inRow).toBe(1);
    });
  });

  it('base = "Oslo" keeps 2 full columns and day = "Fri" keeps 3 full rows', () => {
    const db = database(NO_EDITS);
    const oslo = algebra(db, thetaOf({ ...NO_PARTS, baseOslo: true }), "all").kept;
    const fullColumns = oslo.filter((column) => column.every((cell) => cell));
    const partColumns = oslo.filter((column) => column.some((cell) => cell));
    expect(fullColumns).toHaveLength(2);
    expect(partColumns).toHaveLength(2);

    const fri = algebra(db, thetaOf({ ...NO_PARTS, dayFri: true }), "all").kept;
    let fullRows = 0;
    let partRows = 0;
    db.flights.forEach((_, j) => {
      const row = db.pilots.map((_, i) => fri[i]?.[j] === true);
      fullRows += row.every((cell) => cell) ? 1 : 0;
      partRows += row.some((cell) => cell) ? 1 : 0;
    });
    expect(fullRows).toBe(3);
    expect(partRows).toBe(3);
  });

  it("the projections of the join on the id have the known sizes", () => {
    const db = database(NO_EDITS);
    const theta = thetaOf({ ...NO_PARTS, idMatch: true });
    const all = algebra(db, theta, "all").result;
    expect(all.tuples).toHaveLength(6);
    expect(all.attributes).toHaveLength(7);
    const withoutFliesId = algebra(db, theta, "without-flies-id").result;
    expect(withoutFliesId.tuples).toHaveLength(6);
    expect(withoutFliesId.attributes).toHaveLength(6);
    // Ada and Eli have two flights each. Equal tuples become one.
    const pilotOnly = algebra(db, theta, "pilot-only").result;
    expect(pilotOnly.tuples).toHaveLength(4);
    expect(pilotOnly.attributes).toHaveLength(4);
    expect(pilotOnly.tuples.map((tuple) => tuple[1]).sort()).toEqual(["Ada", "Bo", "Dara", "Eli"]);
  });
});

describe("conditionOf", () => {
  it("is null if no part is on", () => {
    for (const any of BOTH) {
      for (const negate of BOTH) {
        expect(conditionOf({ ...NO_PARTS, any, negate })).toBeNull();
      }
    }
  });

  it("is a condition if a part is on", () => {
    for (const recipe of allRecipes()) {
      if (recipe.idMatch || recipe.baseOslo || recipe.dayFri) {
        expect(conditionOf(recipe), nameOf(NO_EDITS, recipe)).not.toBeNull();
      }
    }
  });

  it("keeps the cells of the plain calculation, for the 32 recipes and the 8 databases", () => {
    for (const edits of allEdits()) {
      const db = database(edits);
      for (const recipe of allRecipes()) {
        const name = nameOf(edits, recipe);
        const { kept } = algebra(db, conditionOf(recipe), "all");
        expect(countTrue(kept), name).toBe(countKept(db, recipe));
        db.pilots.forEach((pilot, i) => {
          db.flights.forEach((flight, j) => {
            expect(kept[i]?.[j], `${name} cell ${i},${j}`).toBe(passes(recipe, pilot, flight));
          });
        });
      }
    }
  });

  it("keeps the known counts of cells for the example", () => {
    const db = database(NO_EDITS);
    const keptFor = (recipe: Partial<Recipe>): number =>
      countTrue(algebra(db, conditionOf({ ...NO_PARTS, ...recipe }), "all").kept);
    expect(keptFor({})).toBe(30);
    expect(keptFor({ any: true, negate: true })).toBe(30);
    expect(keptFor({ idMatch: true })).toBe(6);
    expect(keptFor({ baseOslo: true })).toBe(12);
    expect(keptFor({ dayFri: true })).toBe(15);
    expect(keptFor({ baseOslo: true, dayFri: true })).toBe(6);
    expect(keptFor({ idMatch: true, baseOslo: true })).toBe(3);
    expect(keptFor({ baseOslo: true, dayFri: true, any: true })).toBe(21);
    expect(keptFor({ idMatch: true, negate: true })).toBe(24);
  });
});

describe("matchingPairs", () => {
  const ids = fc.integer({ min: -6, max: 6 });
  const pilotIds = fc.uniqueArray(ids, { maxLength: 10 });
  const flightIds = fc.array(ids, { maxLength: 14 });

  test.prop([pilotIds, flightIds])(
    "gives exactly the pairs with the same id",
    (pilots, flights) => {
      const expected: string[] = [];
      for (let i = 0; i < pilots.length; i += 1) {
        for (let j = 0; j < flights.length; j += 1) {
          if (pilots[i] === flights[j]) {
            expected.push(`${i},${j}`);
          }
        }
      }
      const pairs = matchingPairs(pilots, flights).map(([i, j]) => `${i},${j}`);
      expect([...pairs].sort()).toEqual(expected.sort());
    },
  );

  test.prop([pilotIds, flightIds, ids, fc.nat(), fc.nat()])(
    "throws if two pilots have the same id",
    (pilots, flights, twice, first, second) => {
      // Put the same id at two places of the list.
      const list = pilots.filter((pilotId) => pilotId !== twice);
      list.splice(first % (list.length + 1), 0, twice);
      list.splice(second % (list.length + 1), 0, twice);
      expect(() => matchingPairs(list, flights)).toThrow();
    },
  );

  it("gives the 6 pairs of the example", () => {
    const pairs = matchingPairs(
      SPEC_PILOTS.map((pilot) => pilot.id),
      SPEC_FLIES.map((row) => row.id),
    );
    expect(pairs.map(([i, j]) => `${i},${j}`).sort()).toEqual([
      "0,0",
      "0,1",
      "1,2",
      "3,3",
      "4,4",
      "4,5",
    ]);
  });

  it("gives no pair if one of the lists is empty", () => {
    expect(matchingPairs([], [1, 2])).toEqual([]);
    expect(matchingPairs([1, 2], [])).toEqual([]);
  });

  it("gives no pair for an id that is not a number", () => {
    // NaN === NaN is false, so these two ids are not the same id.
    expect(matchingPairs([Number.NaN], [Number.NaN])).toEqual([]);
    expect(matchingPairs([1, Number.NaN], [Number.NaN, 1])).toEqual([[0, 1]]);
  });
});

describe("largeIds", () => {
  const sizes = fc.tuple(fc.integer({ min: 1, max: 300 }), fc.integer({ min: 0, max: 400 }));

  test.prop([sizes])("the lists have the asked lengths", ([pilots, flights]) => {
    const { pilotIds, flightIds } = largeIds(pilots, flights);
    expect(pilotIds).toHaveLength(pilots);
    expect(flightIds).toHaveLength(flights);
  });

  test.prop([sizes])("the ids of the pilots are different", ([pilots, flights]) => {
    const { pilotIds } = largeIds(pilots, flights);
    expect(new Set(pilotIds).size).toBe(pilots);
  });

  test.prop([sizes])("every flight id is the id of a pilot", ([pilots, flights]) => {
    const { pilotIds, flightIds } = largeIds(pilots, flights);
    const known = new Set(pilotIds);
    for (const flightId of flightIds) {
      expect(known.has(flightId)).toBe(true);
    }
  });

  test.prop([sizes])("the join on the id keeps one pair for each flight", ([pilots, flights]) => {
    const { pilotIds, flightIds } = largeIds(pilots, flights);
    const pairs = matchingPairs(pilotIds, flightIds);
    expect(pairs).toHaveLength(flights);
    expect(new Set(pairs.map(([, j]) => j)).size).toBe(flights);
  });

  it("the large example has 1000 pilots, 1200 flights and 1,200 pairs", () => {
    expect(LARGE).toEqual({ pilots: 1000, flights: 1200 });
    const { pilotIds, flightIds } = largeIds(LARGE.pilots, LARGE.flights);
    expect(pilotIds).toHaveLength(1000);
    expect(flightIds).toHaveLength(1200);
    expect(pilotIds.length * flightIds.length).toBe(1_200_000);
    expect(matchingPairs(pilotIds, flightIds)).toHaveLength(1200);
  });
});
