import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { cameraBasis, nearness, type OrbitPose } from "../../math/camera";
import { hull } from "../../math/hull";
import type { Vec3 } from "../../math/vec3";
import { expectClose, expectCloseVector, isClose } from "../../test/approx";
import { anyNumber, between, real } from "../../test/arbitraries";
import {
  type Area,
  type Box,
  cameraPose,
  fittedPose,
  grouped,
  HEIGHT_PER_ID,
  type Label,
  type Model,
  model,
  ORDER_MAX,
  orderOf,
  type Params,
  PITCH_RANGE,
  type Place,
  placeOf,
  TILTED_VIEW,
  TOP_VIEW,
  tiltOf,
  turnShare,
  YAW_RANGE,
} from "./math";
import { hasMark, MARK_COLUMNS, MARK_LIMIT, MARK_ROWS, toggleMark } from "./math/order";

// ---- The data of the specification, written here a second time ---------------

interface PilotRow {
  readonly id: number;
  readonly name: string;
  readonly base: string;
  readonly hours: number;
}

interface FliesRow {
  readonly id: number;
  readonly code: string;
  readonly day: string;
}

interface Tables {
  readonly pilots: readonly PilotRow[];
  readonly flies: readonly FliesRow[];
}

const SPEC_PILOTS: readonly PilotRow[] = [
  { id: 10, name: "Ada", base: "Oslo", hours: 5200 },
  { id: 20, name: "Bo", base: "Lima", hours: 3100 },
  { id: 30, name: "Chen", base: "Lima", hours: 2800 },
  { id: 40, name: "Dara", base: "Oslo", hours: 4400 },
  { id: 50, name: "Eli", base: "Kyiv", hours: 6100 },
];
const SPEC_FLIES: readonly FliesRow[] = [
  { id: 10, code: "OS1", day: "Mon" },
  { id: 10, code: "OS2", day: "Fri" },
  { id: 20, code: "LM7", day: "Mon" },
  { id: 40, code: "OS1", day: "Fri" },
  { id: 50, code: "KV3", day: "Tue" },
  { id: 50, code: "KV4", day: "Fri" },
];
const FAY: PilotRow = { id: 60, name: "Fay", base: "Kyiv", hours: 1900 };
const ROW_FOR_CHEN: FliesRow = { id: 30, code: "LM9", day: "Tue" };

/**
 * The pick values name a tuple by its slot: its place in the list of all
 * tuples that the data can have. The five pilots, then Fay. The six rows of
 * flies, then the row for Chen. So a pick value names the same tuple for
 * each change of the data.
 */
const SLOT_PILOTS: readonly PilotRow[] = [...SPEC_PILOTS, FAY];
const SLOT_FLIES: readonly FliesRow[] = [...SPEC_FLIES, ROW_FOR_CHEN];

/** The slot of the pilot at an index of the table, or -1 for no pilot. */
function pilotSlot(pilots: readonly PilotRow[], index: number): number {
  const pilot = pilots[index];
  return pilot === undefined ? -1 : SLOT_PILOTS.indexOf(pilot);
}

/** The slot of the row of flies at an index of the table, or -1 for no row. */
function fliesSlot(flies: readonly FliesRow[], index: number): number {
  const row = flies[index];
  return row === undefined ? -1 : SLOT_FLIES.indexOf(row);
}

/** The pick values that point at a pilot and at a row of flies by their index in the tables. -1: none. */
function slotsOf(edits: EditParams, column: number, line: number): Pick<Params, "pickP" | "pickF"> {
  const { pilots, flies } = tablesOf(edits);
  return { pickP: pilotSlot(pilots, column), pickF: fliesSlot(flies, line) };
}

type EditParams = Pick<Params, "extraPilot" | "extraFlight" | "removeFlight">;
type RecipeParams = Pick<Params, "idMatch" | "baseOslo" | "dayFri" | "any" | "negate">;

/** The two tables for the three changes. Sorted by id. Rows with the same id keep the order of the list. */
function tablesOf(edits: EditParams): Tables {
  const pilots = edits.extraPilot === 1 ? [...SPEC_PILOTS, FAY] : [...SPEC_PILOTS];
  const rows = SPEC_FLIES.filter((row) => !(edits.removeFlight === 1 && row.code === "LM7"));
  const flies = edits.extraFlight === 1 ? [...rows, ROW_FOR_CHEN] : rows;
  return {
    pilots: pilots.sort((a, b) => a.id - b.id),
    flies: flies.sort((a, b) => a.id - b.id),
  };
}

/** How many parts the condition has. */
function partsOf(recipe: RecipeParams): number {
  return (
    (recipe.idMatch === 1 ? 1 : 0) + (recipe.baseOslo === 1 ? 1 : 0) + (recipe.dayFri === 1 ? 1 : 0)
  );
}

/** The answer of the condition for one pair, calculated from the two rows. */
function passes(recipe: RecipeParams, pilot: PilotRow, row: FliesRow): boolean {
  const answers: boolean[] = [];
  if (recipe.idMatch === 1) {
    answers.push(pilot.id === row.id);
  }
  if (recipe.baseOslo === 1) {
    answers.push(pilot.base === "Oslo");
  }
  if (recipe.dayFri === 1) {
    answers.push(row.day === "Fri");
  }
  if (answers.length === 0) {
    // No part: there is no selection, and every cell counts as kept.
    return true;
  }
  let all = true;
  let one = false;
  for (const answer of answers) {
    all = all && answer;
    one = one || answer;
  }
  const body = recipe.any === 1 ? one : all;
  return recipe.negate === 1 ? !body : body;
}

interface PlainCounts {
  readonly pilots: number;
  readonly flights: number;
  readonly cells: number;
  readonly kept: number;
  readonly fullColumns: number;
  readonly fullRows: number;
  readonly keptColumns: number;
  readonly keptRows: number;
  readonly idMatches: number;
}

/** The counts of the specification, with plain loops over the two tables. */
function plainCounts(tables: Tables, recipe: RecipeParams): PlainCounts {
  const { pilots, flies } = tables;
  let kept = 0;
  let idMatches = 0;
  let fullColumns = 0;
  let keptColumns = 0;
  let fullRows = 0;
  let keptRows = 0;
  for (const pilot of pilots) {
    let inColumn = 0;
    for (const row of flies) {
      if (passes(recipe, pilot, row)) {
        kept += 1;
        inColumn += 1;
      }
      if (pilot.id === row.id) {
        idMatches += 1;
      }
    }
    fullColumns += inColumn === flies.length ? 1 : 0;
    keptColumns += inColumn > 0 ? 1 : 0;
  }
  for (const row of flies) {
    let inRow = 0;
    for (const pilot of pilots) {
      if (passes(recipe, pilot, row)) {
        inRow += 1;
      }
    }
    fullRows += inRow === pilots.length ? 1 : 0;
    keptRows += inRow > 0 ? 1 : 0;
  }
  return {
    pilots: pilots.length,
    flights: flies.length,
    cells: pilots.length * flies.length,
    kept,
    fullColumns,
    fullRows,
    keptColumns,
    keptRows,
    idMatches,
  };
}

const PROJECTION_NAMES = ["all", "without-flies-id", "pilot-only"] as const;

/** The size of the result table: the different tuples of the kept cells, and the attributes. */
function plainResult(
  tables: Tables,
  recipe: RecipeParams,
  projection: number,
): { readonly tuples: number; readonly attributes: number } {
  const different = new Set<string>();
  let attributes = 0;
  for (const pilot of tables.pilots) {
    for (const row of tables.flies) {
      const ofPilot = [pilot.id, pilot.name, pilot.base, pilot.hours];
      const ofFlies = projection === 0 ? [row.id, row.code, row.day] : [row.code, row.day];
      const tuple = projection === 2 ? ofPilot : [...ofPilot, ...ofFlies];
      attributes = tuple.length;
      if (passes(recipe, pilot, row)) {
        different.add(JSON.stringify(tuple));
      }
    }
  }
  return { tuples: different.size, attributes };
}

// ---- Parameters ----------------------------------------------------------------

/** The initial values of the scene. */
function defaults(): Params {
  return {
    axes: 0,
    fill: 0,
    yaw: TOP_VIEW.yaw,
    pitch: TOP_VIEW.pitch,
    posts: 0,
    sift: 0,
    spot: 0,
    more: 0,
    result: 0,
    dim: 0,
    pickP: -1,
    pickF: -1,
    focus: 1,
    narrow: 1,
    idMatch: 0,
    baseOslo: 0,
    dayFri: 0,
    any: 0,
    negate: 0,
    form: 0,
    quiz: 0,
    review: 0,
    extraPilot: 0,
    extraFlight: 0,
    removeFlight: 0,
    order: 0,
    large: 0,
    guess4: -1,
    marks4: 0,
    guess7: -1,
    marks7: 0,
    projection: 0,
  };
}

/** The initial values with some changes. */
function params(changes: Partial<Params> = {}): Params {
  return { ...defaults(), ...changes };
}

const BITS = [0, 1] as const;

/** The 8 combinations of the three changes of the data. */
function allEdits(): EditParams[] {
  const list: EditParams[] = [];
  for (const extraPilot of BITS) {
    for (const extraFlight of BITS) {
      for (const removeFlight of BITS) {
        list.push({ extraPilot, extraFlight, removeFlight });
      }
    }
  }
  return list;
}

/** The 32 combinations of the three parts, and/or, and not. */
function allRecipes(): RecipeParams[] {
  const list: RecipeParams[] = [];
  for (const idMatch of BITS) {
    for (const baseOslo of BITS) {
      for (const dayFri of BITS) {
        for (const any of BITS) {
          for (const negate of BITS) {
            list.push({ idMatch, baseOslo, dayFri, any, negate });
          }
        }
      }
    }
  }
  return list;
}

type Arbitraries = { readonly [K in keyof Params]: fc.Arbitrary<number> };

const flag = fc.constantFrom(0, 1);
/** A part from 0 to 1. The two ends occur often. */
const part = fc.oneof(between(0, 1), fc.constantFrom(0, 1));
const marks = fc.oneof(
  fc.maxSafeNat().map((n) => n % (MARK_LIMIT + 1)),
  fc.constantFrom(0, MARK_LIMIT),
);
const someMarks = marks.filter((set) => set > 0);

/** Each parameter in the range that the scene uses. */
const SANE: Arbitraries = {
  axes: part,
  fill: part,
  yaw: between(YAW_RANGE[0], YAW_RANGE[1]),
  pitch: between(PITCH_RANGE[0], PITCH_RANGE[1]),
  posts: part,
  sift: part,
  spot: part,
  more: part,
  result: part,
  dim: part,
  pickP: fc.integer({ min: -1, max: 5 }),
  pickF: fc.integer({ min: -1, max: 6 }),
  focus: part,
  narrow: part,
  idMatch: flag,
  baseOslo: flag,
  dayFri: flag,
  any: flag,
  negate: flag,
  form: flag,
  quiz: fc.constantFrom(0, 1, 2),
  review: fc.constantFrom(0, 1, 2),
  extraPilot: flag,
  extraFlight: flag,
  removeFlight: flag,
  order: fc.oneof(between(0, ORDER_MAX), fc.integer({ min: 0, max: ORDER_MAX })),
  large: flag,
  guess4: fc.integer({ min: -1, max: 30 }),
  marks4: marks,
  guess7: fc.integer({ min: -1, max: 30 }),
  marks7: marks,
  projection: fc.constantFrom(0, 1, 2),
};

/** Any number at all, and numbers that are near the usual ranges. */
const strange = fc.oneof(
  anyNumber(),
  real(1e9),
  real(3),
  fc.integer({ min: -3, max: 9 }),
  fc.constantFrom(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.MAX_VALUE,
    -Number.MAX_VALUE,
    Number.MAX_SAFE_INTEGER,
    Number.MIN_VALUE,
    0.5,
  ),
);

function forEachKey(arbitraryOf: (usual: fc.Arbitrary<number>) => fc.Arbitrary<number>) {
  const entries = Object.entries(SANE).map(([key, usual]) => [key, arbitraryOf(usual)]);
  return Object.fromEntries(entries) as Arbitraries;
}

/** Parameters in the ranges of the scene. */
const sane: fc.Arbitrary<Params> = fc.record(SANE);
/** The small example: the large example is off. */
const small: fc.Arbitrary<Params> = sane.map((p) => ({ ...p, large: 0 }));
/** The small example with all cells of the product. */
const filled: fc.Arbitrary<Params> = small.map((p) => ({ ...p, fill: 1 }));
/** Parameters of which some or all are any number: NaN, infinite, negative, very large. */
const wild: fc.Arbitrary<Params> = fc.oneof(
  fc.record(forEachKey((usual) => fc.oneof(usual, usual, strange))),
  fc.record(forEachKey(() => strange)),
);

/** An index from -1 to count - 1, from any natural number. */
function pickOf(seed: number, count: number): number {
  return (seed % (count + 1)) - 1;
}

// ---- Helpers for the picture -------------------------------------------------------

/** A box that is higher than this is a post. A half of a floor is lower. */
const POST_MIN = 0.1;

function isPost(box: Box): boolean {
  return (box.tone === "pilot" || box.tone === "flies") && box.size[2] > POST_MIN;
}

/** True if the box is inside the square of the cell [i, j]. With order = 0 the square starts at [i, j]. */
function inSquare(box: Box, i: number, j: number): boolean {
  const slack = 1e-9;
  const [x, y] = box.center;
  const [width, depth] = box.size;
  return (
    x - width / 2 >= i - slack &&
    x + width / 2 <= i + 1 + slack &&
    y - depth / 2 >= j - slack &&
    y + depth / 2 <= j + 1 + slack
  );
}

function postsOf(m: Model, i: number, j: number): Box[] {
  return m.boxes.filter((box) => isPost(box) && inSquare(box, i, j));
}

function allPosts(m: Model): Box[] {
  return m.boxes.filter(isPost);
}

/** True if the place is inside the area with these corners. */
function inside(corners: readonly Place[], [x, y]: Place): boolean {
  let hit = false;
  for (let a = 0; a < corners.length; a += 1) {
    const [xa, ya] = corners[a] ?? [Number.NaN, Number.NaN];
    const [xb, yb] = corners[(a + 1) % corners.length] ?? [Number.NaN, Number.NaN];
    if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) {
      hit = !hit;
    }
  }
  return hit;
}

function keysOf(area: Area): string {
  return Object.keys(area.set).sort().join("+");
}

/** The areas of the cells while no question is open: a click sets the two pick values. */
function pickAreas(m: Model): Area[] {
  return m.areas.filter((area) => keysOf(area) === "pickF+pickP");
}

function finiteAll(numbers: readonly number[]): boolean {
  return numbers.every((value) => Number.isFinite(value));
}

function inUnit(value: number): boolean {
  return value >= 0 && value <= 1;
}

/** The cells of a set of marks, as texts. */
function membersOf(set: number): string[] {
  const cells: string[] = [];
  for (let i = 0; i < MARK_COLUMNS; i += 1) {
    for (let j = 0; j < MARK_ROWS; j += 1) {
      if (hasMark(set, i, j)) {
        cells.push(`${i},${j}`);
      }
    }
  }
  return cells;
}

/** Every part of the model that is not finite or is outside of its range. One check for the whole model is fast. */
function problemsOf(m: Model): string[] {
  const problems: string[] = [];
  for (const box of m.boxes) {
    if (!finiteAll(box.center)) {
      problems.push(`box center ${box.center.join(" ")}`);
    }
    if (!finiteAll(box.size) || box.size.some((side) => side < 0)) {
      problems.push(`box size ${box.size.join(" ")}`);
    }
    if (!inUnit(box.fade)) {
      problems.push(`box fade ${box.fade}`);
    }
    if (!inUnit(box.clear)) {
      problems.push(`box clear ${box.clear}`);
    }
  }
  for (const label of m.labels) {
    if (!finiteAll(label.at)) {
      problems.push(`label ${label.key} at ${label.at.join(" ")}`);
    }
    if (!inUnit(label.strength)) {
      problems.push(`label ${label.key} strength ${label.strength}`);
    }
  }
  for (const area of m.areas) {
    for (const corner of area.corners) {
      if (!finiteAll(corner)) {
        problems.push(`area ${area.key} corner ${corner.join(" ")}`);
      }
    }
  }
  return problems;
}

function expectSound(m: Model): void {
  expect(problemsOf(m)).toEqual([]);
}

function expectUniqueKeys(m: Model): void {
  const labelKeys = m.labels.map((label) => label.key);
  expect(new Set(labelKeys).size).toBe(labelKeys.length);
  const areaKeys = m.areas.map((area) => area.key);
  expect(new Set(areaKeys).size).toBe(areaKeys.length);
}

// ---- The tests -------------------------------------------------------------------

describe("model for any numbers", () => {
  test.prop([wild])("does not throw, and all boxes, labels and areas are sound", (p) => {
    expectSound(model(p));
  });

  test.prop([sane])("all boxes, labels and areas are sound in the ranges of the scene", (p) => {
    expectSound(model(p));
  });

  test.prop([wild])("the same parameters give an equal model", (p) => {
    expect(model(p)).toEqual(model({ ...p }));
  });

  test.prop([wild])("the keys of the labels and of the areas are unique", (p) => {
    expectUniqueKeys(model(p));
  });

  test.prop([sane])("the keys are unique in the ranges of the scene", (p) => {
    expectUniqueKeys(model(p));
  });

  it("is sound and has unique keys at the initial values and with everything on", () => {
    const start = model(defaults());
    expectSound(start);
    expectUniqueKeys(start);
    // The join on the id after the test, with posts, the result table and a picked cell.
    const shown = { axes: 1, fill: 1, posts: 1, sift: 1, spot: 1, result: 1 };
    const tilted = { yaw: TILTED_VIEW.yaw, pitch: TILTED_VIEW.pitch };
    for (const edits of allEdits()) {
      const full = model(params({ ...edits, ...shown, ...tilted, idMatch: 1, pickP: 0, pickF: 0 }));
      expectSound(full);
      expectUniqueKeys(full);
      expect(full.boxes.length).toBeGreaterThan(0);
      expect(full.labels.length).toBeGreaterThan(0);
      expect(full.areas.length).toBeGreaterThan(0);
    }
  });
});

describe("counts", () => {
  it("agree with plain counts for the 8 databases and the 32 recipes", () => {
    for (const edits of allEdits()) {
      for (const recipe of allRecipes()) {
        const name = JSON.stringify({ edits, recipe });
        const expected = plainCounts(tablesOf(edits), recipe);
        const { counts } = model(params({ ...edits, ...recipe }));
        expect(counts.pilots, name).toBe(expected.pilots);
        expect(counts.flights, name).toBe(expected.flights);
        expect(counts.cells, name).toBe(expected.pilots * expected.flights);
        expect(counts.kept, name).toBe(expected.kept);
        expect(counts.fullColumns, name).toBe(expected.fullColumns);
        expect(counts.fullRows, name).toBe(expected.fullRows);
        expect(counts.keptColumns, name).toBe(expected.keptColumns);
        expect(counts.keptRows, name).toBe(expected.keptRows);
        expect(counts.idMatches, name).toBe(expected.idMatches);
      }
    }
  });

  test.prop([small])("do not depend on the parameters of the picture", (p) => {
    const expected = plainCounts(tablesOf(p), p);
    const { counts } = model(p);
    expect({
      pilots: counts.pilots,
      flights: counts.flights,
      cells: counts.cells,
      kept: counts.kept,
      fullColumns: counts.fullColumns,
      fullRows: counts.fullRows,
      keptColumns: counts.keptColumns,
      keptRows: counts.keptRows,
      idMatches: counts.idMatches,
    }).toEqual(expected);
  });

  it("give the size of the result table for the three projections", () => {
    for (const edits of allEdits()) {
      for (const recipe of allRecipes()) {
        for (const projection of [0, 1, 2]) {
          const name = JSON.stringify({ edits, recipe, projection });
          const expected = plainResult(tablesOf(edits), recipe, projection);
          const { counts } = model(params({ ...edits, ...recipe, projection }));
          expect(counts.resultTuples, name).toBe(expected.tuples);
          expect(counts.resultAttributes, name).toBe(expected.attributes);
        }
      }
    }
  });

  test.prop([small])("the size of the result table does not depend on the picture", (p) => {
    const expected = plainResult(tablesOf(p), p, p.projection);
    const { counts } = model(p);
    expect(counts.resultTuples).toBe(expected.tuples);
    expect(counts.resultAttributes).toBe(expected.attributes);
  });

  it("remaining is kept after the whole test, and all cells before the test", () => {
    for (const edits of allEdits()) {
      for (const recipe of allRecipes()) {
        const name = JSON.stringify({ edits, recipe });
        const expected = plainCounts(tablesOf(edits), recipe);
        const after = model(params({ ...edits, ...recipe, fill: 1, sift: 1 })).counts;
        expect(after.remaining, name).toBe(expected.kept);
        const before = model(params({ ...edits, ...recipe, fill: 1, sift: 0 })).counts;
        expect(before.remaining, name).toBe(expected.cells);
      }
    }
  });

  test.prop([small])("remaining is kept with sift = 1 and all cells with sift = 0", (p) => {
    const expected = plainCounts(tablesOf(p), p);
    expect(model({ ...p, sift: 1, narrow: 1 }).counts.remaining).toBe(expected.kept);
    expect(model({ ...p, sift: 0 }).counts.remaining).toBe(expected.cells);
  });

  test.prop([small])(
    "at the start of `narrow`, the cells that the condition keeps without base = “Oslo” are still there",
    (base) => {
      const p = { ...base, baseOslo: 1, sift: 1, narrow: 0 };
      const wider = { ...p, baseOslo: 0 };
      const { pilots, flies } = tablesOf(p);
      let there = 0;
      for (const pilot of pilots) {
        for (const row of flies) {
          // Without another part there is no condition from before.
          const before = partsOf(wider) > 0 && passes(wider, pilot, row);
          there += before || passes(p, pilot, row) ? 1 : 0;
        }
      }
      expect(model(p).counts.remaining).toBe(there);
    },
  );

  test.prop([small, part])(
    "`narrow` changes nothing without base = “Oslo” in the condition",
    (base, narrow) => {
      const p = { ...base, baseOslo: 0 };
      expect(model({ ...p, narrow })).toEqual(model({ ...p, narrow: 1 }));
    },
  );

  test.prop([small])("shown is all cells with fill = 1 and no cell with fill = 0", (p) => {
    const expected = plainCounts(tablesOf(p), p);
    expect(model({ ...p, fill: 1 }).counts.shown).toBe(expected.cells);
    expect(model({ ...p, fill: 0 }).counts.shown).toBe(0);
  });
});

describe("the known numbers of the example", () => {
  const countsFor = (changes: Partial<Params>): Model["counts"] => model(params(changes)).counts;

  it("the product has 30 tuples and 7 attributes", () => {
    const counts = countsFor({});
    expect(counts.pilots).toBe(5);
    expect(counts.flights).toBe(6);
    expect(counts.cells).toBe(30);
    expect(counts.kept).toBe(30);
    expect(counts.resultTuples).toBe(30);
    expect(counts.resultAttributes).toBe(7);
  });

  it("pilot.id = flies.id keeps 6, one in each row of flies", () => {
    const counts = countsFor({ idMatch: 1 });
    expect(counts.kept).toBe(6);
    expect(counts.idMatches).toBe(6);
    // 6 cells in 6 rows, and no row is empty: one in each row.
    expect(counts.keptRows).toBe(6);
    expect(counts.fullRows).toBe(0);
    expect(counts.fullColumns).toBe(0);
  });

  it('base = "Oslo" keeps 12: 2 full columns', () => {
    const counts = countsFor({ baseOslo: 1 });
    expect(counts.kept).toBe(12);
    expect(counts.fullColumns).toBe(2);
    expect(counts.keptColumns).toBe(2);
  });

  it('day = "Fri" keeps 15: 3 full rows', () => {
    const counts = countsFor({ dayFri: 1 });
    expect(counts.kept).toBe(15);
    expect(counts.fullRows).toBe(3);
    expect(counts.keptRows).toBe(3);
  });

  it("the conditions with two parts and with not keep 6, 3, 21 and 24", () => {
    expect(countsFor({ baseOslo: 1, dayFri: 1 }).kept).toBe(6);
    expect(countsFor({ idMatch: 1, baseOslo: 1 }).kept).toBe(3);
    expect(countsFor({ baseOslo: 1, dayFri: 1, any: 1 }).kept).toBe(21);
    expect(countsFor({ idMatch: 1, negate: 1 }).kept).toBe(24);
  });

  it("the projections of the join on the id have 6 x 7, 6 x 6 and 4 x 4", () => {
    const all = countsFor({ idMatch: 1, projection: 0 });
    expect([all.resultTuples, all.resultAttributes]).toEqual([6, 7]);
    const withoutFliesId = countsFor({ idMatch: 1, projection: 1 });
    expect([withoutFliesId.resultTuples, withoutFliesId.resultAttributes]).toEqual([6, 6]);
    const pilotOnly = countsFor({ idMatch: 1, projection: 2 });
    expect([pilotOnly.resultTuples, pilotOnly.resultAttributes]).toEqual([4, 4]);
  });

  it("the pilots without a row in flies are Chen, or the known names after a change", () => {
    expect(model(params()).missing).toEqual(["Chen"]);
    expect(model(params({ extraFlight: 1 })).missing).toEqual([]);
    expect(model(params({ removeFlight: 1 })).missing).toEqual(["Bo", "Chen"]);
    expect(model(params({ extraPilot: 1 })).missing).toEqual(["Chen", "Fay"]);
  });

  it("the large example has 1000 pilots, 1200 flights, 1,200,000 cells and keeps 1,200", () => {
    const counts = countsFor({ large: 1, idMatch: 1 });
    expect(counts.pilots).toBe(1000);
    expect(counts.flights).toBe(1200);
    expect(counts.cells).toBe(1_200_000);
    expect(counts.kept).toBe(1200);
  });
});

describe("recipe, form and projection", () => {
  test.prop([sane])("recipe has the parts that are on, and their count", (p) => {
    const { recipe } = model({ ...p, large: 0 });
    expect(recipe.idMatch).toBe(p.idMatch === 1);
    expect(recipe.baseOslo).toBe(p.baseOslo === 1);
    expect(recipe.dayFri).toBe(p.dayFri === 1);
    expect(recipe.any).toBe(p.any === 1);
    expect(recipe.negate).toBe(p.negate === 1);
    expect(recipe.parts).toBe(partsOf(p));
  });

  test.prop([sane, fc.oneof(real(3), between(0, 1), fc.constantFrom(0.5, 0.49, 0, 1))])(
    "form is 1 if the parameter is 0.5 or more, else 0",
    (p, form) => {
      expect(model({ ...p, form }).form).toBe(form >= 0.5 ? 1 : 0);
    },
  );

  it("form is 0 for a parameter that is not a number or is infinite below", () => {
    expect(model(params({ form: Number.NaN })).form).toBe(0);
    expect(model(params({ form: Number.NEGATIVE_INFINITY })).form).toBe(0);
  });

  it("form is 1 for a parameter that is infinite above", () => {
    expect(model(params({ form: Number.POSITIVE_INFINITY })).form).toBe(1);
  });

  test.prop([sane, fc.constantFrom(0, 1, 2)])("projection has a name for 0, 1 and 2", (p, n) => {
    expect(model({ ...p, projection: n }).projection).toBe(PROJECTION_NAMES[n]);
  });
});

describe("idsAgree", () => {
  test.prop([small])(
    "is true exactly if each pair that passes has the same id on both sides",
    (p) => {
      const { pilots, flies } = tablesOf(p);
      let agree = true;
      for (const pilot of pilots) {
        for (const row of flies) {
          if (passes(p, pilot, row) && pilot.id !== row.id) {
            agree = false;
          }
        }
      }
      expect(model(p).idsAgree).toBe(agree);
    },
  );

  it("is true for the join on the id and false for the product", () => {
    expect(model(params({ idMatch: 1 })).idsAgree).toBe(true);
    expect(model(params()).idsAgree).toBe(false);
    expect(model(params({ baseOslo: 1 })).idsAgree).toBe(false);
  });

  test.prop([sane])("is true for the large example", (p) => {
    expect(model({ ...p, large: 1 }).idsAgree).toBe(true);
  });
});

describe("the large example", () => {
  test.prop([sane])("has 1,200,000 cells and keeps 1,200, whatever the condition is", (p) => {
    const m = model({ ...p, large: 1 });
    expect(m.large).toBe(true);
    expect(m.counts.pilots).toBe(1000);
    expect(m.counts.flights).toBe(1200);
    expect(m.counts.cells).toBe(1_200_000);
    expect(m.counts.kept).toBe(1200);
  });

  test.prop([sane])("has no areas", (p) => {
    expect(model({ ...p, large: 1 }).areas).toEqual([]);
  });

  test.prop([sane])("is off for the parameter 0", (p) => {
    expect(model({ ...p, large: 0 }).large).toBe(false);
  });
});

describe("missing", () => {
  test.prop([small])("has the names of the pilots without a row in flies, in order", (p) => {
    const { pilots, flies } = tablesOf(p);
    const expected: string[] = [];
    for (const pilot of pilots) {
      let rows = 0;
      for (const row of flies) {
        rows += row.id === pilot.id ? 1 : 0;
      }
      if (rows === 0) {
        expected.push(pilot.name);
      }
    }
    expect(model(p).missing).toEqual(expected);
  });

  it("has the known names for each of the 8 databases", () => {
    const known: Readonly<Record<string, readonly string[]>> = {
      "000": ["Chen"],
      "001": ["Bo", "Chen"],
      "010": [],
      "011": ["Bo"],
      "100": ["Chen", "Fay"],
      "101": ["Bo", "Chen", "Fay"],
      "110": ["Fay"],
      "111": ["Bo", "Fay"],
    };
    for (const edits of allEdits()) {
      const name = `${edits.extraPilot}${edits.extraFlight}${edits.removeFlight}`;
      expect(model(params(edits)).missing, name).toEqual(known[name]);
    }
  });
});

describe("picked", () => {
  it("has the pilot and the flight of the two slots, for the 8 databases", () => {
    for (const edits of allEdits()) {
      const { pilots, flies } = tablesOf(edits);
      // Each slot, also the slot of a tuple that is not in this database: then nothing is picked.
      for (let pickP = -1; pickP < SLOT_PILOTS.length; pickP += 1) {
        for (let pickF = -1; pickF < SLOT_FLIES.length; pickF += 1) {
          const name = JSON.stringify({ edits, pickP, pickF });
          const pilot = SLOT_PILOTS[pickP];
          const row = SLOT_FLIES[pickF];
          const { picked } = model(params({ ...edits, pickP, pickF }));
          expect(picked.pilot, name).toEqual(
            pilot !== undefined && pilots.includes(pilot) ? pilot : null,
          );
          expect(picked.flight, name).toEqual(
            row !== undefined && flies.includes(row) ? row : null,
          );
        }
      }
    }
  });

  test.prop([
    small,
    fc.nat(),
    fc.nat(),
    fc.record({ extraPilot: flag, extraFlight: flag, removeFlight: flag }),
  ])(
    "a change of the data does not move the pick to another tuple",
    (base, seedP, seedF, edits) => {
      const before = tablesOf(base);
      const pickP = pilotSlot(before.pilots, pickOf(seedP, before.pilots.length));
      const pickF = fliesSlot(before.flies, pickOf(seedF, before.flies.length));
      const first = model({ ...base, pickP, pickF }).picked;
      const second = model({ ...base, ...edits, pickP, pickF }).picked;
      // After the change, the picked tuple is the same one, or it is no longer in the data.
      const after = tablesOf(edits);
      const pilotStays = first.pilot !== null && after.pilots.some((p) => p.id === first.pilot?.id);
      const rowStays =
        first.flight !== null &&
        after.flies.some((r) => r.code === first.flight?.code && r.day === first.flight?.day);
      expect(second.pilot).toEqual(pilotStays ? first.pilot : null);
      expect(second.flight).toEqual(rowStays ? first.flight : null);
    },
  );

  test.prop([small, fc.nat(), fc.nat()])(
    "does not depend on the other parameters",
    (base, seedP, seedF) => {
      const { pilots, flies } = tablesOf(base);
      const pickP = pickOf(seedP, pilots.length);
      const pickF = pickOf(seedF, flies.length);
      const { picked } = model({
        ...base,
        pickP: pilotSlot(pilots, pickP),
        pickF: fliesSlot(flies, pickF),
      });
      expect(picked.pilot).toEqual(pilots[pickP] ?? null);
      expect(picked.flight).toEqual(flies[pickF] ?? null);
    },
  );

  it("has no two rows of flies with the same id and the same code, so that a caption can name a row by them", () => {
    for (const edits of allEdits()) {
      const names = tablesOf(edits).flies.map((row) => `${row.id} ${row.code}`);
      expect(new Set(names).size, JSON.stringify(edits)).toBe(names.length);
    }
  });
});

describe("guess", () => {
  const typed = fc.integer({ min: 0, max: 30 });

  /**
   * The question in the picture: the open question (quiz), or the question
   * in review while no question is open. With a question open, the value of
   * review has no effect.
   */
  const shown = fc.record({
    question: fc.constantFrom(4, 7),
    open: fc.boolean(),
    otherReview: fc.constantFrom(0, 1, 2),
  });
  function stateOf(question: number, open: boolean, otherReview: number) {
    const n = question === 4 ? 1 : 2;
    return open ? { quiz: n, review: otherReview } : { quiz: 0, review: n };
  }

  test.prop([sane, typed, shown, fc.integer({ min: -1, max: 30 })])(
    "is the typed answer to the question in the picture, whatever the other answer is",
    (base, answer, { question, open, otherReview }, other) => {
      const answers =
        question === 4 ? { guess4: answer, guess7: other } : { guess4: other, guess7: answer };
      const p = { ...base, ...answers, ...stateOf(question, open, otherReview) };
      expect(model(p).guess).toBe(answer);
    },
  );

  test.prop([sane])("is null while no question is open and no question is in review", (base) => {
    expect(model({ ...base, quiz: 0, review: 0 }).guess).toBeNull();
  });

  // The marks of a question count while that question is in the picture.
  const marked = fc.record({
    set: marks,
    question: fc.constantFrom(4, 7),
    open: fc.boolean(),
    otherReview: fc.constantFrom(0, 1, 2),
    otherSet: marks,
  });

  test.prop([small, marked])(
    "is the count of the marked cells that exist, if no answer is typed",
    (base, { set, question, open, otherReview, otherSet }) => {
      const { pilots, flies } = tablesOf(base);
      let count = 0;
      for (let i = 0; i < pilots.length; i += 1) {
        for (let j = 0; j < flies.length; j += 1) {
          count += hasMark(set, i, j) ? 1 : 0;
        }
      }
      const p: Params = {
        ...base,
        guess4: -1,
        guess7: -1,
        // The marks of the other question do not count.
        marks4: question === 4 ? set : otherSet,
        marks7: question === 7 ? set : otherSet,
        ...stateOf(question, open, otherReview),
      };
      expect(model(p).guess).toBe(count > 0 ? count : null);
    },
  );

  it("is null without an answer and without marks", () => {
    expect(model(defaults()).guess).toBeNull();
  });

  it("does not count a mark on a cell that does not exist", () => {
    // Column 5 exists only with the pilot Fay. Row 6 exists only with the row for Chen.
    const sixthColumn = toggleMark(0, 5, 0);
    expect(model(params({ quiz: 1, marks4: sixthColumn })).guess).toBeNull();
    expect(model(params({ quiz: 1, marks4: sixthColumn, extraPilot: 1 })).guess).toBe(1);
    const seventhRow = toggleMark(0, 0, 6);
    expect(model(params({ quiz: 2, marks7: seventhRow })).guess).toBeNull();
    expect(model(params({ quiz: 2, marks7: seventhRow, extraFlight: 1 })).guess).toBe(1);
  });

  it("counts every cell of the largest database", () => {
    // 6 pilots and 7 rows of flies: all 42 cells fit in the set of marks.
    const edits = { extraPilot: 1, extraFlight: 1, removeFlight: 0 };
    expect(model(params({ ...edits, quiz: 1, marks4: MARK_LIMIT })).guess).toBe(42);
  });
});

describe("areas", () => {
  /** The areas of the cells while a question is open: a click sets the marks of that question. */
  function expectMarkAreas(p: Params, key: "marks4" | "marks7"): void {
    const { pilots, flies } = tablesOf(p);
    const before = p[key];
    const areas = model(p).areas.filter((area) => key in area.set);
    expect(areas).toHaveLength(pilots.length * flies.length);
    const cells = new Set<string>();
    for (const area of areas) {
      expect(keysOf(area)).toBe(key);
      const after = area.set[key] ?? Number.NaN;
      // The new set differs from the old set in one cell, and the cell exists.
      const old = membersOf(before);
      const now = membersOf(after);
      const changed = [
        ...now.filter((cell) => !old.includes(cell)),
        ...old.filter((cell) => !now.includes(cell)),
      ];
      expect(changed).toHaveLength(1);
      const [i, j] = (changed[0] ?? "").split(",").map(Number);
      expect(i).toBeLessThan(pilots.length);
      expect(j).toBeLessThan(flies.length);
      expect(area.pressed).toBe(old.includes(changed[0] ?? ""));
      cells.add(changed[0] ?? "");
    }
    expect(cells.size).toBe(pilots.length * flies.length);
  }

  test.prop([filled])("there is one area for each cell, each pilot and each row of flies", (p) => {
    const { pilots, flies } = tablesOf(p);
    const { areas } = model(p);
    expect(areas).toHaveLength(pilots.length * flies.length + pilots.length + flies.length);
    expect(areas.filter((area) => keysOf(area) === "pickP")).toHaveLength(pilots.length);
    expect(areas.filter((area) => keysOf(area) === "pickF")).toHaveLength(flies.length);
  });

  test.prop([small])("each pilot and each row of flies has an area for any fill", (p) => {
    const { pilots, flies } = tablesOf(p);
    const { areas } = model(p);
    expect(areas.filter((area) => keysOf(area) === "pickP")).toHaveLength(pilots.length);
    expect(areas.filter((area) => keysOf(area) === "pickF")).toHaveLength(flies.length);
  });

  // The product fills cell by cell: all rows of the first pilot, then the next pilot.
  // A cell that is not in the picture yet cannot be clicked.
  test.prop([small, between(0, 1)])(
    "while the product fills, exactly the cells that are complete have an area",
    (base, fill) => {
      const { pilots, flies } = tablesOf(base);
      const all = pilots.length * flies.length;
      const m = model({ ...base, fill, order: 0 });
      const cellAreas = m.areas.filter((area) => !["pickP", "pickF"].includes(keysOf(area)));
      const wrong: string[] = [];
      for (let i = 0; i < pilots.length; i += 1) {
        for (let j = 0; j < flies.length; j += 1) {
          // The cell number n is complete when the product has filled n + 1 cells.
          const complete = fill * all >= i * flies.length + j + 1;
          const middle = placeOf(m.camera, [i + 0.5, j + 0.5, 0]);
          const here = cellAreas.filter((area) => inside(area.corners, middle)).length;
          if (here !== (complete ? 1 : 0)) {
            wrong.push(`${here} areas lie on the cell ${i},${j} at fill ${fill}`);
          }
        }
      }
      expect(wrong).toEqual([]);
      expect(cellAreas).toHaveLength(Math.min(all, Math.floor(fill * all + 1e-9)));
    },
  );

  test.prop([filled, fc.nat(), fc.nat()])(
    "with quiz = 0 a cell area picks its cell, or lets the cell go that is picked already",
    (base, seedP, seedF) => {
      const { pilots, flies } = tablesOf(base);
      const pickP = pickOf(seedP, pilots.length);
      const pickF = pickOf(seedF, flies.length);
      const m = model({
        ...base,
        quiz: 0,
        pickP: pilotSlot(pilots, pickP),
        pickF: fliesSlot(flies, pickF),
      });
      const expected: string[] = [];
      for (let i = 0; i < pilots.length; i += 1) {
        for (let j = 0; j < flies.length; j += 1) {
          const picked = i === pickP && j === pickF;
          expected.push(
            picked ? "-1,-1,pressed" : `${pilotSlot(pilots, i)},${fliesSlot(flies, j)},free`,
          );
        }
      }
      const actual = pickAreas(m).map(
        (area) => `${area.set.pickP},${area.set.pickF},${area.pressed ? "pressed" : "free"}`,
      );
      expect(actual.sort()).toEqual(expected.sort());
    },
  );

  test.prop([filled])("the area of a cell lies on that cell in the picture", (base) => {
    const { pilots, flies } = tablesOf(base);
    // With order = 0 the cell [i, j] is the square from [i, j] to [i + 1, j + 1] on the ground.
    const m = model({ ...base, quiz: 0, pickP: -1, pickF: -1, order: 0 });
    const areas = pickAreas(m);
    expect(areas).toHaveLength(pilots.length * flies.length);
    // An area has the middle of its own cell inside, and the middle of no other cell.
    const wrong: string[] = [];
    for (let i = 0; i < pilots.length; i += 1) {
      for (let j = 0; j < flies.length; j += 1) {
        const middle = placeOf(m.camera, [i + 0.5, j + 0.5, 0]);
        for (const area of areas) {
          const own =
            area.set.pickP === pilotSlot(pilots, i) && area.set.pickF === fliesSlot(flies, j);
          if (inside(area.corners, middle) !== own) {
            wrong.push(`${area.key} and the cell ${i},${j}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  test.prop([filled, marks, fc.constantFrom(1, 2)])(
    "with quiz = 1 a cell area toggles its cell in marks4, and with quiz = 2 in marks7",
    (base, set, quiz) => {
      if (quiz === 1) {
        expectMarkAreas({ ...base, quiz, marks4: set, marks7: 0 }, "marks4");
      } else {
        expectMarkAreas({ ...base, quiz, marks4: 0, marks7: set }, "marks7");
      }
    },
  );

  test.prop([filled, marks, someMarks, fc.constantFrom(1, 2)])(
    "the marks of the other question do not change what a cell area does",
    (base, set, other, quiz) => {
      if (quiz === 1) {
        expectMarkAreas({ ...base, quiz, marks4: set, marks7: other }, "marks4");
      } else {
        expectMarkAreas({ ...base, quiz, marks4: other, marks7: set }, "marks7");
      }
    },
  );

  test.prop([filled, fc.integer({ min: 0, max: ORDER_MAX })])(
    "for each whole order of the rows, the area of a cell lies under the posts of that cell",
    (base, order) => {
      // Between two whole orders the cells move through each other, so this is for whole orders.
      // Without a condition and with posts = 1, each cell has a post for each of its two ids.
      const p: Params = {
        ...base,
        order,
        quiz: 0,
        pickP: -1,
        pickF: -1,
        idMatch: 0,
        baseOslo: 0,
        dayFri: 0,
        posts: 1,
        sift: 0,
      };
      const { pilots, flies } = tablesOf(p);
      const m = model(p);
      const areas = pickAreas(m);
      expect(areas).toHaveLength(pilots.length * flies.length);
      const wrong: string[] = [];
      for (const area of areas) {
        const pilot = SLOT_PILOTS[area.set.pickP ?? -1];
        const row = SLOT_FLIES[area.set.pickF ?? -1];
        if (pilot === undefined || row === undefined) {
          wrong.push(`the area ${area.key} picks no cell`);
          continue;
        }
        // The posts that stand on the ground inside the area.
        const onArea = allPosts(m).filter((box) =>
          inside(area.corners, placeOf(m.camera, [box.center[0], box.center[1], 0])),
        );
        const tones = onArea.map((box) => box.tone).sort();
        if (tones.join(" ") !== "flies pilot") {
          wrong.push(`the area of ${pilot.name} and ${row.code} has the posts: ${tones.join(" ")}`);
        }
        for (const box of onArea) {
          const id = box.tone === "pilot" ? pilot.id : row.id;
          if (!isClose(box.size[2], id * HEIGHT_PER_ID)) {
            wrong.push(`the ${box.tone} post on the area of ${pilot.name} and ${row.code}`);
          }
        }
      }
      expect(wrong).toEqual([]);
    },
  );

  test.prop([filled, marks, fc.constantFrom(1, 2)])(
    "with a question open, the area that lies on a cell toggles that cell",
    (base, set, quiz) => {
      const key = quiz === 1 ? "marks4" : "marks7";
      // With order = 0 the cell [i, j] is the square from [i, j] to [i + 1, j + 1] on the ground.
      // The other question has no marks here. Another test gives it marks.
      const p: Params = {
        ...base,
        quiz,
        order: 0,
        marks4: quiz === 1 ? set : 0,
        marks7: quiz === 2 ? set : 0,
      };
      const { pilots, flies } = tablesOf(p);
      const m = model(p);
      const areas = m.areas.filter((area) => key in area.set);
      const wrong: string[] = [];
      for (let i = 0; i < pilots.length; i += 1) {
        for (let j = 0; j < flies.length; j += 1) {
          const name = `${i},${j}`;
          const middle = placeOf(m.camera, [i + 0.5, j + 0.5, 0]);
          const here = areas.filter((area) => inside(area.corners, middle));
          const [area] = here;
          if (here.length !== 1 || area === undefined) {
            wrong.push(`${here.length} areas lie on the cell ${name}`);
            continue;
          }
          // The new set is the old set with this cell changed, and with no other cell changed.
          const marked = hasMark(set, i, j);
          const expected = membersOf(set).filter((cell) => cell !== name);
          if (!marked) {
            expected.push(name);
          }
          const now = membersOf(area.set[key] ?? Number.NaN);
          if (now.sort().join(" ") !== expected.sort().join(" ")) {
            wrong.push(`the area on the cell ${name} gives the cells ${now.join(" ")}`);
          }
          if (area.pressed !== marked) {
            wrong.push(`the area on the cell ${name} has pressed = ${area.pressed}`);
          }
        }
      }
      expect(wrong).toEqual([]);
    },
  );

  // The next three tests are not from the text of the specification. They state
  // what "the area of a tuple" means: its label names the tuple, and it lies on
  // the text of the tuple. They do not use exact places or exact words.
  test.prop([filled])(
    "the area that lies on a cell names the pilot and the row of that cell",
    (base) => {
      const { pilots, flies } = tablesOf(base);
      // With order = 0 the cell [i, j] is the square from [i, j] to [i + 1, j + 1] on the ground.
      const m = model({ ...base, order: 0 });
      const areas = m.areas.filter((area) => !["pickP", "pickF"].includes(keysOf(area)));
      const wrong: string[] = [];
      pilots.forEach((pilot, i) => {
        flies.forEach((row, j) => {
          const middle = placeOf(m.camera, [i + 0.5, j + 0.5, 0]);
          const here = areas.filter((area) => inside(area.corners, middle));
          const [area] = here;
          if (here.length !== 1 || area === undefined) {
            wrong.push(`${here.length} areas lie on the cell ${i},${j}`);
            return;
          }
          for (const word of [pilot.name, row.code, row.day]) {
            if (!area.label.includes(word)) {
              wrong.push(`the label "${area.label}" of the cell ${i},${j} has no "${word}"`);
            }
          }
        });
      });
      expect(wrong).toEqual([]);
    },
  );

  test.prop([small, fc.nat()])(
    "the area that picks a pilot names that pilot and lies on its name",
    (base, seedP) => {
      const { pilots } = tablesOf(base);
      const pickP = pickOf(seedP, pilots.length);
      // No row is picked and the result table is not there. So no other text has the name of a pilot.
      const m = model({ ...base, pickP: pilotSlot(pilots, pickP), pickF: -1, result: 0 });
      const areas = m.areas.filter((area) => keysOf(area) === "pickP");
      const wrong: string[] = [];
      pilots.forEach((pilot, i) => {
        const own = areas.filter(
          (area) => area.set.pickP === (i === pickP ? -1 : pilotSlot(pilots, i)),
        );
        const [area] = own;
        if (own.length !== 1 || area === undefined) {
          wrong.push(`${own.length} areas pick ${pilot.name}`);
          return;
        }
        if (!area.label.includes(pilot.name)) {
          wrong.push(`the label "${area.label}" has no "${pilot.name}"`);
        }
        const names = m.labels.filter((label) => label.text === pilot.name && label.strength > 0);
        if (!names.some((label) => inside(area.corners, label.at))) {
          wrong.push(`the area that picks ${pilot.name} does not lie on the name`);
        }
      });
      expect(wrong).toEqual([]);
    },
  );

  test.prop([small, fc.nat()])(
    "the area that picks a row of flies names that row and lies on its code",
    (base, seedF) => {
      const { flies } = tablesOf(base);
      const pickF = pickOf(seedF, flies.length);
      // No pilot is picked and the result table is not there. So a code is only at its rows of flies.
      const m = model({ ...base, pickP: -1, pickF: fliesSlot(flies, pickF), result: 0 });
      const areas = m.areas.filter((area) => keysOf(area) === "pickF");
      const wrong: string[] = [];
      flies.forEach((row, j) => {
        const name = `${row.code} on ${row.day}`;
        const own = areas.filter(
          (area) => area.set.pickF === (j === pickF ? -1 : fliesSlot(flies, j)),
        );
        const [area] = own;
        if (own.length !== 1 || area === undefined) {
          wrong.push(`${own.length} areas pick ${name}`);
          return;
        }
        for (const word of [row.code, row.day]) {
          if (!area.label.includes(word)) {
            wrong.push(`the label "${area.label}" of ${name} has no "${word}"`);
          }
        }
        const codes = m.labels.filter((label) => label.text === row.code && label.strength > 0);
        if (!codes.some((label) => inside(area.corners, label.at))) {
          wrong.push(`the area that picks ${name} does not lie on the code`);
        }
      });
      expect(wrong).toEqual([]);
    },
  );

  test.prop([small, fc.nat(), fc.nat()])(
    "a pilot area picks its pilot, or lets the pilot go that is picked already",
    (base, seedP, seedF) => {
      const { pilots, flies } = tablesOf(base);
      const pickP = pickOf(seedP, pilots.length);
      const m = model({
        ...base,
        pickP: pilotSlot(pilots, pickP),
        pickF: fliesSlot(flies, pickOf(seedF, flies.length)),
      });
      const expected = pilots.map((_, i) => (i === pickP ? -1 : pilotSlot(pilots, i)));
      const actual = m.areas
        .filter((area) => keysOf(area) === "pickP")
        .map((area) => area.set.pickP);
      expect(actual.sort()).toEqual(expected.sort());
    },
  );

  test.prop([small, fc.nat(), fc.nat()])(
    "an area of a row of flies picks its row, or lets the row go that is picked already",
    (base, seedP, seedF) => {
      const { pilots, flies } = tablesOf(base);
      const pickF = pickOf(seedF, flies.length);
      const m = model({
        ...base,
        pickP: pilotSlot(pilots, pickOf(seedP, pilots.length)),
        pickF: fliesSlot(flies, pickF),
      });
      const expected = flies.map((_, j) => (j === pickF ? -1 : fliesSlot(flies, j)));
      const actual = m.areas
        .filter((area) => keysOf(area) === "pickF")
        .map((area) => area.set.pickF);
      expect(actual.sort()).toEqual(expected.sort());
    },
  );
});

describe("areas of the posts", () => {
  /** A drawn part of a cell: its square on the ground, or a part that stands on it. */
  interface Part {
    readonly center: Vec3;
    readonly size: Vec3;
  }

  /**
   * How near to the camera the line of sight through a place of the picture
   * enters a part. Null if the line misses the part. `grow` makes the part
   * larger (or smaller, below 0) on each side.
   */
  function entry(pose: OrbitPose, place: Place, part: Part, grow: number): number | null {
    const { right, up, back } = cameraBasis(pose.yaw, pose.pitch);
    const x = (place[0] / 100) * pose.height;
    const y = (-place[1] / 100) * pose.height;
    // The line of sight is origin + t * back. A greater t is nearer to the camera.
    let from = Number.NEGATIVE_INFINITY;
    let to = Number.POSITIVE_INFINITY;
    for (const axis of [0, 1, 2] as const) {
      const origin = pose.target[axis] + right[axis] * x + up[axis] * y;
      const low = part.center[axis] - part.size[axis] / 2 - grow;
      const high = part.center[axis] + part.size[axis] / 2 + grow;
      if (low > high) {
        return null;
      }
      if (back[axis] === 0) {
        if (origin < low || origin > high) {
          return null;
        }
      } else {
        const a = (low - origin) / back[axis];
        const b = (high - origin) / back[axis];
        from = Math.max(from, Math.min(a, b));
        to = Math.min(to, Math.max(a, b));
      }
    }
    return from <= to ? to : null;
  }

  /** A box of a post. The two halves of the floor are below the ground. */
  function stands(box: Box): boolean {
    return (box.tone === "pilot" || box.tone === "flies") && box.center[2] > 0;
  }

  /**
   * The cell that the person sees at a place of the picture: the cell of the
   * nearest part on the line of sight. A part is the square of a cell or a
   * post. Null if no cell is there. The cells are at the places of order = 0.
   */
  function cellSeen(m: Model, tables: Tables, place: Place, grow: number): string | null {
    let best: { key: string; near: number } | null = null;
    tables.pilots.forEach((pilot, i) => {
      tables.flies.forEach((row, j) => {
        const parts: Part[] = [
          { center: [i + 0.5, j + 0.5, 0], size: [1, 1, 0] },
          ...m.boxes.filter((box) => stands(box) && inSquare(box, i, j)),
        ];
        for (const part of parts) {
          const near = entry(m.camera, place, part, grow);
          if (near !== null && (best === null || near > best.near)) {
            best = { key: `cell.${pilot.id}.${row.code}.${row.day}`, near };
          }
        }
      });
    });
    return (best as { key: string } | null)?.key ?? null;
  }

  /** The area that gets a click at a place: the last area of the list that has the place. */
  function areaAt(m: Model, place: Place): Area | undefined {
    return [...m.areas]
      .reverse()
      .find(
        (area) =>
          inside(area.corners, place) || area.raised.some((outline) => inside(outline, place)),
      );
  }

  // A place in the picture: the picture is 16 to 9, and its height is 100.
  const somewhere: fc.Arbitrary<Place> = fc.tuple(between(-88, 88), between(-50, 50));

  /**
   * The small example with all cells, at the places of order = 0. The two
   * tables are at the grid: before that, their text is where the grid will be.
   */
  const standing = filled.map((p) => ({ ...p, order: 0, axes: 1 }));

  /** The places to try: random places, and the middle of the top and of the height of each post. */
  function placesOf(m: Model, random: readonly Place[]): Place[] {
    const places = [...random];
    for (const box of m.boxes.filter(stands)) {
      const [x, y, z] = box.center;
      places.push(placeOf(m.camera, [x, y, z + box.size[2] / 2]), placeOf(m.camera, [x, y, z]));
    }
    return places;
  }

  test.prop([standing, fc.array(somewhere, { minLength: 20, maxLength: 60 })])(
    "a click on a cell or on a post goes to the cell that the person sees there",
    (p, random) => {
      const m = model(p);
      const tables = tablesOf(p);
      const wrong: string[] = [];
      for (const place of placesOf(m, random)) {
        const seen = cellSeen(m, tables, place, 1e-6);
        // Near an edge of a part the answer depends on rounding. Such a place says nothing.
        if (seen !== cellSeen(m, tables, place, -1e-6)) {
          continue;
        }
        const area = areaAt(m, place);
        // The text of a pilot or of a row of flies is page text on top of the picture.
        // A click on it goes to the text, also where a post is behind it.
        if (area !== undefined && !area.key.startsWith("cell.")) {
          continue;
        }
        const clicked = area?.key ?? null;
        if (clicked !== seen) {
          wrong.push(
            `at ${place.map((v) => v.toFixed(2)).join(", ")}: sees ${seen}, clicks ${area?.key}`,
          );
        }
      }
      expect(wrong).toEqual([]);
    },
  );

  /** The places of the eight corners of a part in the picture. */
  function cornersOf(m: Model, part: Part): Place[] {
    const corners: Place[] = [];
    for (const dx of [-0.5, 0.5]) {
      for (const dy of [-0.5, 0.5]) {
        for (const dz of [-0.5, 0.5]) {
          corners.push(
            placeOf(m.camera, [
              part.center[0] + dx * part.size[0],
              part.center[1] + dy * part.size[1],
              part.center[2] + dz * part.size[2],
            ]),
          );
        }
      }
    }
    return corners;
  }

  /** An outline as text, without the order of its corners and without the rounding of its last digits. */
  function outlineText(outline: readonly Place[]): string {
    return outline
      .map(([x, y]) => `${x.toFixed(6)} ${y.toFixed(6)}`)
      .sort()
      .join(", ");
  }

  test.prop([standing])(
    "each post has its outline in the area of its cell, and there is no other raised outline",
    (p) => {
      const m = model(p);
      const tables = tablesOf(p);
      let outlines = 0;
      tables.pilots.forEach((pilot, i) => {
        tables.flies.forEach((row, j) => {
          const area = m.areas.find((a) => a.key === `cell.${pilot.id}.${row.code}.${row.day}`);
          const parts = m.boxes.filter((box) => stands(box) && inSquare(box, i, j));
          const drawn = (area?.raised ?? []).map(outlineText).sort();
          const expected = parts.map((part) => outlineText(hull(cornersOf(m, part)))).sort();
          expect(drawn).toEqual(expected);
          outlines += drawn.length;
        });
      });
      // No other area has a raised outline.
      expect(m.areas.reduce((sum, area) => sum + area.raised.length, 0)).toBe(outlines);
    },
  );

  test.prop([standing])("without posts, no area has a raised outline", (p) => {
    const m = model({ ...p, posts: 0 });
    expect(m.areas.every((area) => area.raised.length === 0)).toBe(true);
  });

  it("in the tilted view of the steps, the top of the post of Bo and OS1 belongs to that cell, not to the cell behind", () => {
    const m = model(
      params({ axes: 1, fill: 1, posts: 1, yaw: TILTED_VIEW.yaw, pitch: TILTED_VIEW.pitch }),
    );
    // The pilot post of Bo, id 20, in the row of OS1 on Mon.
    const top = placeOf(m.camera, [1.34, 0.5, 20 * HEIGHT_PER_ID - 0.01]);
    expect(areaAt(m, top)?.key).toBe("cell.20.OS1.Mon");
    // Without posts, the same place is on the ground of a cell behind.
    const flat = model(
      params({ axes: 1, fill: 1, posts: 0, yaw: TILTED_VIEW.yaw, pitch: TILTED_VIEW.pitch }),
    );
    expect(areaAt(flat, top)?.key).not.toBe("cell.20.OS1.Mon");
  });
});

describe("the order of the rows", () => {
  test.prop([anyNumber()])(
    "orderOf is a whole number from 0 to ORDER_MAX for any number",
    (value) => {
      const order = orderOf(value);
      expect(Number.isInteger(order)).toBe(true);
      expect(order).toBeGreaterThanOrEqual(0);
      expect(order).toBeLessThanOrEqual(ORDER_MAX);
    },
  );

  it("orderOf keeps a whole order and takes the nearest order for a value between two", () => {
    for (let order = 0; order <= ORDER_MAX; order += 1) {
      expect(orderOf(order)).toBe(order);
      expect(orderOf(order + 0.2)).toBe(order);
      expect(orderOf(order - 0.2)).toBe(order);
    }
  });

  test.prop([sane, between(0, ORDER_MAX)])(
    "a value between two orders gives the picture of a whole order: no rows that lie on each other",
    (p, order) => {
      const between2 = model({ ...p, order });
      const whole = model({ ...p, order: orderOf(order) });
      expect(between2.boxes).toEqual(whole.boxes);
      expect(between2.labels).toEqual(whole.labels);
      expect(between2.areas).toEqual(whole.areas);
    },
  );

  test.prop([filled, between(0, ORDER_MAX)])(
    "for each value of the order, the cells are on a grid: each cell has its own square",
    (base, order) => {
      const m = model({ ...base, order, quiz: 0, pickP: -1, pickF: -1 });
      const corners = pickAreas(m).map((area) => {
        const [x, y] = area.corners[0] ?? [Number.NaN, Number.NaN];
        return `${x.toFixed(6)} ${y.toFixed(6)}`;
      });
      expect(new Set(corners).size).toBe(corners.length);
    },
  );
});

describe("the text beside the grid", () => {
  /** The texts of the labels that can be seen, by key. */
  function seen(m: Model): Map<string, string> {
    return new Map(
      m.labels.filter((label) => label.strength > 0.01).map((label) => [label.key, label.text]),
    );
  }

  // A condition with two or three parts. The height of a post can show one comparison only.
  const twoParts = fc
    .record({ idMatch: flag, baseOslo: flag, dayFri: flag })
    .filter((recipe) => recipe.idMatch + recipe.baseOslo + recipe.dayFri >= 2);
  const anyPitch = between(PITCH_RANGE[0], PITCH_RANGE[1]);

  test.prop([small, twoParts, anyPitch, between(0.05, 1)])(
    "says in each view why the posts do not come up for a condition with more than one comparison",
    (base, recipe, pitch, posts) => {
      // The result table is not there, so the place of the note is free.
      const m = model({ ...base, ...recipe, pitch, posts, result: 0 });
      const texts = seen(m);
      expect(`${texts.get("key.none")} ${texts.get("key.none.2")}`).toBe(
        "The height can show one comparison only.",
      );
      expect(allPosts(m)).toEqual([]);
    },
  );

  test.prop([small, anyPitch])("has no such note while the posts are down", (base, pitch) => {
    const texts = seen(model({ ...base, pitch, posts: 0 }));
    expect(texts.has("key.none")).toBe(false);
    expect(texts.has("key.none.2")).toBe(false);
  });

  test.prop([small, fc.record({ idMatch: flag, baseOslo: flag, dayFri: flag }), anyPitch, part])(
    "has no such note for a condition that the posts can show",
    (base, recipe, pitch, posts) => {
      fc.pre(recipe.idMatch + recipe.baseOslo + recipe.dayFri <= 1);
      const texts = seen(model({ ...base, ...recipe, pitch, posts }));
      expect(texts.has("key.none")).toBe(false);
    },
  );

  const COLOR_WORDS = /\b(amber|yellow|blue|pink|orange|red|green|white|gr[ae]y)\b/i;

  test.prop([sane])(
    "no text of the picture names a color: the color can change, and not everybody sees it",
    (p) => {
      const named = model(p)
        .labels.map((label) => label.text)
        .filter((text) => COLOR_WORDS.test(text));
      expect(named).toEqual([]);
    },
  );

  test.prop([sane, fc.integer({ min: 0, max: 30 }), fc.constantFrom(1, 2)])(
    "the answer of the person shows for the small example only",
    (base, answer, question) => {
      const asked = { quiz: question, guess4: answer, guess7: answer, result: 0 };
      // The count is there when the product has a cell.
      const small1 = model({ ...base, ...asked, large: 0, fill: 1 });
      expect(seen(small1).get("guess")).toBe(`your answer: ${answer}`);
      const large1 = model({ ...base, ...asked, large: 1, fill: 1 });
      expect(seen(large1).has("guess")).toBe(false);
    },
  );
});

describe("focus: the posts that the picture is about are solid", () => {
  /** A box is like glass if the objects behind it show through. */
  function isGlass(box: Box): boolean {
    return box.clear > 0;
  }

  /** The small example with all cells and with its posts up, at the places of order = 0. */
  const upright = filled.map((p) => ({ ...p, order: 0, axes: 1, posts: 1 }));
  /** No condition, or pilot.id = flies.id: each cell has two posts. */
  const idRecipe = flag.map((idMatch) => ({ idMatch, baseOslo: 0, dayFri: 0, negate: 0 }));
  const JOIN_ON_ID = { idMatch: 1, baseOslo: 0, dayFri: 0, negate: 0 };
  const NO_PICK = { pickP: -1, pickF: -1 };

  /** The cells of the picture with the slots of their tuples. */
  function cellsOf(p: Params): { i: number; j: number; pilot: PilotRow; row: FliesRow }[] {
    const { pilots, flies } = tablesOf(p);
    return pilots.flatMap((pilot, i) => flies.map((row, j) => ({ i, j, pilot, row })));
  }

  test.prop([upright, idRecipe, fc.nat(), fc.nat()])(
    "with a cell, a column or a row that is pointed at, exactly its posts are solid",
    (base, recipe, seedP, seedF) => {
      const p = { ...base, ...recipe, sift: 0, spot: 0, focus: 1 };
      const { pilots, flies } = tablesOf(p);
      const column = pickOf(seedP, pilots.length);
      const line = pickOf(seedF, flies.length);
      fc.pre(column >= 0 || line >= 0);
      // A click sets the slots of the tuples.
      const m = model({ ...p, ...slotsOf(p, column, line) });
      for (const { i, j } of cellsOf(p)) {
        const inFocus = (column < 0 || column === i) && (line < 0 || line === j);
        const posts = postsOf(m, i, j);
        expect(posts).toHaveLength(2);
        for (const post of posts) {
          expect(isGlass(post), `the ${post.tone} post of the cell ${i},${j}`).toBe(!inFocus);
        }
      }
    },
  );

  test.prop([small, fc.nat(), fc.nat()])(
    "at the end of the way back from one cell to all cells, the picture is the picture without a cell",
    (base, seedP, seedF) => {
      const p = { ...base, focus: 0 };
      const { pilots, flies } = tablesOf(p);
      const pick = slotsOf(p, pickOf(seedP, pilots.length), pickOf(seedF, flies.length));
      // The bold text goes at the end.
      const textsOf = (m: Model): Omit<Label, "strong">[] =>
        m.labels.filter((label) => label.strength > 0.003).map(({ strong: _, ...rest }) => rest);
      const one = model({ ...p, ...pick });
      const all = model({ ...p, ...NO_PICK });
      expect(one.boxes).toEqual(all.boxes);
      expect(textsOf(one)).toEqual(textsOf(all));
      expect(one.camera).toEqual(all.camera);
    },
  );

  test.prop([upright, idRecipe, between(0.05, 0.95), fc.nat(), fc.nat()])(
    "on that way, the other posts are between glass and solid, and the posts of the cell stay solid",
    (base, recipe, focus, seedP, seedF) => {
      const p = { ...base, ...recipe, sift: 0, spot: 0 };
      const { pilots, flies } = tablesOf(p);
      const [column, line] = [seedP % pilots.length, seedF % flies.length];
      const pick = slotsOf(p, column, line);
      const now = model({ ...p, ...pick, focus });
      const full = model({ ...p, ...pick, focus: 1 });
      for (const { i, j } of cellsOf(p)) {
        const own = i === column && j === line;
        postsOf(now, i, j).forEach((post, k) => {
          const most = postsOf(full, i, j)[k]?.clear ?? Number.NaN;
          expect(post.clear > 0 && post.clear < most, `the cell ${i},${j}`).toBe(!own);
        });
      }
    },
  );

  test.prop([upright, idRecipe])(
    "before the test and with nothing pointed at, all posts are solid",
    (base, recipe) => {
      const m = model({ ...base, ...recipe, ...NO_PICK, sift: 0, spot: 0 });
      expect(allPosts(m).length).toBeGreaterThan(0);
      expect(allPosts(m).filter(isGlass)).toEqual([]);
    },
  );

  test.prop([upright, between(0.15, 0.95)])(
    "while the test runs, each row is tested, or waits as glass behind the row that is tested",
    (base, sift) => {
      const m = model({ ...base, ...JOIN_ON_ID, ...NO_PICK, sift, spot: 0 });
      const { pilots, flies } = tablesOf(base);
      // For each row from the front: is it like glass?
      const glass = flies.map((_, j) => {
        const posts = pilots.flatMap((__, i) => postsOf(m, i, j));
        const count = posts.filter(isGlass).length;
        // The posts of one row wait together.
        expect([0, posts.length]).toContain(count);
        return count > 0;
      });
      expect([...glass].sort()).toEqual(glass);
      // The first row is not a row that waits, and the last row waits until the test is near it.
      expect(glass[0]).toBe(false);
      if (sift < 0.6) {
        expect(glass.at(-1)).toBe(true);
      }
    },
  );

  test.prop([upright])(
    "with the mark on the pilots without a row in flies, only their posts are solid",
    (base) => {
      const p = { ...base, ...JOIN_ON_ID, ...NO_PICK, sift: 1, spot: 1 };
      const m = model(p);
      const { flies } = tablesOf(p);
      const isMissing = (id: number): boolean => flies.every((row) => row.id !== id);
      const someMissing = tablesOf(p).pilots.some((pilot) => isMissing(pilot.id));
      for (const { i, j, pilot, row } of cellsOf(p)) {
        const posts = postsOf(m, i, j);
        const name = `the cell ${i},${j}`;
        // A pilot without a row in flies gets its posts back. The kept cells never lost them.
        expect(posts, name).toHaveLength(isMissing(pilot.id) || pilot.id === row.id ? 2 : 0);
        for (const post of posts) {
          // Without such a pilot the picture is about the kept cells.
          expect(isGlass(post), name).toBe(someMissing && !isMissing(pilot.id));
        }
      }
    },
  );

  test.prop([sane])(
    "the boxes that are like glass are the last ones, and the far ones come first",
    (p) => {
      const m = model(p);
      const first = m.boxes.findIndex(isGlass);
      const glass = first < 0 ? [] : m.boxes.slice(first);
      expect(glass.every(isGlass)).toBe(true);
      const depths = glass.map((box) => nearness(m.camera, [box.center[0], box.center[1], 0]));
      expect([...depths].sort((a, b) => a - b)).toEqual(depths);
    },
  );
});

describe("the text of the tuples", () => {
  const PILOT = ["id", "name", "base", "hours"];
  const FLIES = ["id", "code", "day"];

  /** The strength of the value k of a pilot, and of a row of flies. */
  function pilotText(m: Model, pilot: PilotRow, k: number): Label {
    return labelOf(m, `pilot.${pilot.id}.${k}`);
  }
  function fliesText(m: Model, row: FliesRow, k: number): Label {
    return labelOf(m, `flies.${row.code}.${row.day}.${k}`);
  }
  function labelOf(m: Model, key: string): Label {
    const label = m.labels.find((candidate) => candidate.key === key);
    if (label === undefined) {
      throw new Error(`There is no text ${key}.`);
    }
    return label;
  }
  const seen = (label: Label): boolean => label.strength > 0.01;

  test.prop([small])("the two tables show all attributes", (base) => {
    const p = { ...base, axes: 0 };
    const m = model(p);
    const { pilots, flies } = tablesOf(p);
    for (const pilot of pilots) {
      expect(PILOT.filter((_, k) => seen(pilotText(m, pilot, k)))).toEqual(PILOT);
    }
    for (const row of flies) {
      expect(FLIES.filter((_, k) => seen(fliesText(m, row, k)))).toEqual(FLIES);
    }
  });

  test.prop([small, flag])(
    "at the axes, a tuple shows its id and its name, and base or day only with `more` or for a condition that reads it",
    (base, more) => {
      const p = { ...base, axes: 1, more };
      const m = model(p);
      const { pilots, flies } = tablesOf(p);
      const withBase = more === 1 || p.baseOslo === 1;
      const withDay = more === 1 || p.dayFri === 1;
      for (const pilot of pilots) {
        expect(PILOT.filter((_, k) => seen(pilotText(m, pilot, k)))).toEqual(
          withBase ? ["id", "name", "base"] : ["id", "name"],
        );
      }
      for (const row of flies) {
        expect(FLIES.filter((_, k) => seen(fliesText(m, row, k)))).toEqual(
          withDay ? ["id", "code", "day"] : ["id", "code"],
        );
      }
      // The names of the attributes show with their values.
      const named = (side: string, names: string[]): string[] =>
        names.filter((name) => seen(labelOf(m, `${side}.${name}`)));
      expect(named("pilot", PILOT)).toEqual(withBase ? ["id", "name", "base"] : ["id", "name"]);
      expect(named("flies", FLIES)).toEqual(withDay ? ["id", "code", "day"] : ["id", "code"]);
    },
  );

  test.prop([small, part])(
    "at the axes, no two values of a tuple lie on each other while base and day come in",
    (base, more) => {
      const p = { ...base, axes: 1, more };
      const m = model(p);
      const { pilots, flies } = tablesOf(p);
      for (const pilot of pilots) {
        const lines = PILOT.map((_, k) => pilotText(m, pilot, k))
          .filter(seen)
          .map((label) => label.at[1]);
        lines.slice(1).forEach((y, k) => {
          expect(y - (lines[k] ?? 0)).toBeGreaterThan(5);
        });
      }
      for (const row of flies) {
        // Each text ends at its place, and the widest text is less than 9 wide.
        const ends = FLIES.map((_, k) => fliesText(m, row, k))
          .filter(seen)
          .map((label) => label.at[0]);
        ends.slice(1).forEach((x, k) => {
          expect(x - (ends[k] ?? 0)).toBeGreaterThan(9);
        });
      }
    },
  );

  test.prop([small, fc.nat(), fc.nat()])(
    "with a tuple that is pointed at, its text is brighter than the text of the others",
    (base, seedP, seedF) => {
      const p = { ...base, axes: 1, focus: 1 };
      const { pilots, flies } = tablesOf(p);
      const column = pickOf(seedP, pilots.length);
      const line = pickOf(seedF, flies.length);
      const m = model({ ...p, ...slotsOf(p, column, line) });
      // The second value is the name of the tuple: it does not depend on the condition.
      if (column >= 0) {
        const own = pilots.map((pilot) => pilotText(m, pilot, 1).strength);
        expect(own.filter((strength) => strength === 1)).toHaveLength(1);
        expect(own[column]).toBe(1);
      }
      if (line >= 0) {
        const own = flies.map((row) => fliesText(m, row, 1).strength);
        expect(own.filter((strength) => strength === 1)).toHaveLength(1);
        expect(own[line]).toBe(1);
      }
    },
  );

  test.prop([small])(
    "with the mark on the pilots without a row in flies, their names are bright and the others are not",
    (base) => {
      const recipe = { idMatch: 1, baseOslo: 0, dayFri: 0, negate: 0 };
      const p = { ...base, ...recipe, axes: 1, spot: 1, pickP: -1 };
      const m = model(p);
      const { pilots, flies } = tablesOf(p);
      const missing = pilots.filter((pilot) => flies.every((row) => row.id !== pilot.id));
      for (const pilot of pilots) {
        const bright = missing.length === 0 || missing.includes(pilot);
        expect(pilotText(m, pilot, 1).strength === 1, pilot.name).toBe(bright);
      }
    },
  );

  test.prop([small])("an attribute that the condition does not read is not bright", (base) => {
    fc.pre(partsOf(base) > 0);
    const p = { ...base, axes: 1, more: 1, pickP: -1, pickF: -1, spot: 0 };
    const m = model(p);
    const { pilots, flies } = tablesOf(p);
    for (const pilot of pilots) {
      expect(pilotText(m, pilot, 0).strength === 1).toBe(p.idMatch === 1);
      expect(pilotText(m, pilot, 2).strength === 1).toBe(p.baseOslo === 1);
    }
    for (const row of flies) {
      expect(fliesText(m, row, 0).strength === 1).toBe(p.idMatch === 1);
      expect(fliesText(m, row, 2).strength === 1).toBe(p.dayFri === 1);
    }
  });
});

describe("the text for one cell", () => {
  /** The texts that can be seen, by key. */
  function seen(m: Model): Map<string, string> {
    return new Map(
      m.labels.filter((label) => label.strength > 0.01).map((label) => [label.key, label.text]),
    );
  }
  /** One cell is pointed at, and the result table is not there. */
  const pointed = fc.tuple(filled, fc.nat(), fc.nat()).map(([base, seedP, seedF]) => {
    const p = { ...base, axes: 1, result: 0, focus: 1 };
    const { pilots, flies } = tablesOf(p);
    const column = seedP % pilots.length;
    const line = seedF % flies.length;
    return {
      p: { ...p, ...slotsOf(p, column, line) },
      pilot: pilots[column] as PilotRow,
      row: flies[line] as FliesRow,
    };
  });

  test.prop([pointed])("from above, it shows the 7 values of the cell", ({ p, pilot, row }) => {
    const texts = seen(model({ ...p, pitch: 90 }));
    const values = [pilot.id, pilot.name, pilot.base, pilot.hours, row.id, row.code, row.day].map(
      String,
    );
    expect(values.map((_, k) => texts.get(`card.value.${k}`))).toEqual(values);
    expect(texts.has("card.sign")).toBe(false);
  });

  test.prop([pointed])(
    "in the tilted view, it shows the comparison of the heights in place of the 7 values",
    ({ p, pilot, row }) => {
      const texts = seen(model({ ...p, pitch: TILTED_VIEW.pitch }));
      const parts = partsOf(p);
      if (parts > 1) {
        // The heights show nothing, so the 7 values stay.
        expect(texts.has("card.sign")).toBe(false);
        expect(texts.get("card.value.1")).toBe(pilot.name);
        return;
      }
      const [left, right, equal] =
        p.baseOslo === 1
          ? [pilot.base, "“Oslo”", pilot.base === "Oslo"]
          : p.dayFri === 1
            ? [row.day, "“Fri”", row.day === "Fri"]
            : [String(pilot.id), String(row.id), pilot.id === row.id];
      expect(texts.get("card.left")).toBe(left);
      expect(texts.get("card.right")).toBe(right);
      expect(texts.get("card.sign")).toBe(equal ? "=" : "≠");
      expect(texts.has("card.value.1")).toBe(false);
    },
  );

  test.prop([pointed])(
    "the two numbers on level posts do not touch: the posts of a cell are side by side",
    ({ p, pilot, row }) => {
      const recipe = { idMatch: 0, baseOslo: 0, dayFri: 0 };
      const m = model({ ...p, ...recipe, pitch: TILTED_VIEW.pitch, posts: 1, sift: 0 });
      const left = m.labels.find((label) => label.key === "top.pilot");
      const right = m.labels.find((label) => label.key === "top.flies");
      expect([left?.text, right?.text]).toEqual([String(pilot.id), String(row.id)]);
      // The left number ends at its place, and the right number starts at its place.
      expect([left?.anchor, right?.anchor]).toEqual(["end", "start"]);
      expect((right?.at[0] ?? 0) - (left?.at[0] ?? 0)).toBeGreaterThan(0);
    },
  );
});

describe("the marks of the person", () => {
  test.prop([filled, fc.nat(), fc.nat(), between(PITCH_RANGE[0], PITCH_RANGE[1]), part])(
    "a marked cell has a frame that the two posts of the cell do not cover",
    (base, seedP, seedF, pitch, posts) => {
      const recipe = { idMatch: 1, baseOslo: 0, dayFri: 0, negate: 0 };
      const { pilots, flies } = tablesOf(base);
      const [column, line] = [seedP % pilots.length, seedF % flies.length];
      const p = { ...base, ...recipe, pitch, posts, pickP: -1, pickF: -1, quiz: 1, sift: 0 };
      const plain = model({ ...p, marks4: 0 });
      const mark = plain.areas.find(
        (area) =>
          area.key === `cell.${pilots[column]?.id}.${flies[line]?.code}.${flies[line]?.day}`,
      )?.set;
      const marked = model({ ...p, ...mark });
      const frame = marked.boxes.filter((box) => box.tone === "text");
      expect(plain.boxes.filter((box) => box.tone === "text")).toEqual([]);
      expect(frame).toHaveLength(4);
      if (pitch <= TILTED_VIEW.pitch && posts === 1) {
        // The side of the frame, from its middle, and the reach of the posts from the middle of the cell.
        const xs = frame.map((box) => box.center[0]);
        const reach =
          Math.max(...frame.map((box) => box.center[0])) - (Math.min(...xs) + Math.max(...xs)) / 2;
        const own = postsOf(marked, column, line);
        const middle =
          (Math.min(...own.map((post) => post.center[0])) +
            Math.max(...own.map((post) => post.center[0]))) /
          2;
        const covered = Math.max(...own.map((post) => post.center[0] + post.size[0] / 2)) - middle;
        expect(reach).toBeGreaterThan(covered);
      }
    },
  );
});

describe("the count of tuples", () => {
  /** All cells exist, and the result table is not there. */
  const counted = filled.map((p) => ({ ...p, result: 0 }));
  /** The count with the small line above it. */
  const textOf = (m: Model): string =>
    m.labels
      .filter((label) => label.key === "count.of" || label.key === "count")
      .map((label) => label.text)
      .join(" ");

  test.prop([counted])("without a condition, it is the size of the product", (base) => {
    const p = { ...base, idMatch: 0, baseOslo: 0, dayFri: 0 };
    expect(textOf(model(p))).toBe(`${plainCounts(tablesOf(p), p).cells} tuples`);
  });

  test.prop([counted, fc.constantFrom(1, 2)])(
    "with a condition, and before the test or with an open question, it says that it is the size of the product",
    (p, question) => {
      fc.pre(partsOf(p) > 0);
      const expected = `the product: ${plainCounts(tablesOf(p), p).cells} tuples`;
      expect(textOf(model({ ...p, sift: 0, quiz: 0 }))).toBe(expected);
      expect(textOf(model({ ...p, quiz: question }))).toBe(expected);
    },
  );

  test.prop([counted])("after the test, it is the size of the product and of the result", (p) => {
    fc.pre(partsOf(p) > 0);
    const { cells, kept } = plainCounts(tablesOf(p), p);
    const m = model({ ...p, sift: 1, narrow: 1, quiz: 0 });
    expect(textOf(m)).toBe(`${cells} → ${kept} tuples`);
  });

  /** Measured in the browser: "30 → 6 tuples" is 30.5 wide. */
  const WIDTH_OF_A_SIGN = 2.4;

  it("no post is behind the count, at each turn of the tilted view and for each change of the data", () => {
    const wrong: string[] = [];
    for (const edits of allEdits()) {
      for (const pitch of [PITCH_RANGE[0], 30, TILTED_VIEW.pitch]) {
        for (let yaw = YAW_RANGE[0]; yaw <= YAW_RANGE[1]; yaw += 5) {
          for (const change of [{ sift: 0 }, { sift: 1 }, { sift: 0.5, order: 2 }]) {
            const view = { ...edits, idMatch: 1, pitch, yaw, ...change };
            const m = model(params({ axes: 1, fill: 1, posts: 1, ...view }));
            const count = m.labels.find((label) => label.key === "count");
            const [x, y] = count?.at ?? [Number.NaN, Number.NaN];
            const left = x - ((count?.text.length ?? 0) * WIDTH_OF_A_SIGN) / 2;
            const behind = m.areas
              .flatMap((area) => area.raised)
              .filter(
                (outline) =>
                  !(
                    Math.max(...outline.map((corner) => corner[0])) <= left ||
                    Math.min(...outline.map((corner) => corner[1])) >= y + 2.6 ||
                    Math.max(...outline.map((corner) => corner[1])) <= y - 2.6
                  ),
              );
            if (!(left > 0) || behind.length > 0) {
              wrong.push(`${JSON.stringify(view)}: ${behind.length} posts`);
            }
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  test.prop([small, between(0.5, 1)])(
    "a hidden result table has no text: its size can be the answer to an open question",
    (p, dim) => {
      const labels = model({ ...p, dim }).labels.filter((label) => label.key.startsWith("result."));
      expect(labels).toEqual([]);
    },
  );
});

describe("the picture of the large example", () => {
  const edits = fc.record({ extraPilot: flag, extraFlight: flag, removeFlight: flag });

  test.prop([sane, edits])(
    "does not change with a change of the data of the small example",
    (base, change) => {
      const plain = model({ ...base, large: 1, extraPilot: 0, extraFlight: 0, removeFlight: 0 });
      const changed = model({ ...base, large: 1, ...change });
      expect(changed.boxes).toEqual(plain.boxes);
      expect(changed.labels).toEqual(plain.labels);
      expect(changed.camera).toEqual(plain.camera);
    },
  );

  test.prop([sane])("names only the attribute id of each relation", (base) => {
    const names = model({ ...base, large: 1 })
      .labels.filter((label) => /^(pilot|flies)\.[a-z]+$/.test(label.key))
      .map((label) => label.key)
      .sort();
    expect(names).toEqual(["flies.id", "pilot.id"]);
  });

  it("says in two short lines that it has only ids, and what the condition is", () => {
    const m = model(params({ axes: 1, fill: 1, large: 1 }));
    const texts = new Map(m.labels.map((label) => [label.key, label.text]));
    expect(texts.get("large.note")).toBe("The large example has only ids.");
    expect(texts.get("large.condition")).toBe("The condition is pilot.id = flies.id.");
  });
});

describe("grouped", () => {
  const whole = fc.oneof(fc.integer({ min: 0, max: 99_999 }), fc.nat(), fc.maxSafeNat());

  test.prop([whole])("without the commas it is the plain decimal text of the number", (n) => {
    expect(grouped(n).replaceAll(",", "")).toBe(String(n));
  });

  test.prop([whole])("has a comma between each three digits", (n) => {
    const [first, ...rest] = grouped(n).split(",");
    expect(first).toMatch(/^\d{1,3}$/);
    for (const group of rest) {
      expect(group).toMatch(/^\d{3}$/);
    }
  });

  it("gives the known texts", () => {
    expect(grouped(1200000)).toBe("1,200,000");
    expect(grouped(1200)).toBe("1,200");
    expect(grouped(1000)).toBe("1,000");
    expect(grouped(999)).toBe("999");
    expect(grouped(30)).toBe("30");
    expect(grouped(0)).toBe("0");
  });
});

describe("cameraPose", () => {
  const DEGREE = Math.PI / 180;
  const GRID_MIDDLE: Vec3 = [2.5, 3, 0];
  const degrees = fc.oneof(real(400), between(-90, 90), fc.constantFrom(0, 20, 42, 90, -75, 75));

  function limited(value: number, [min, max]: readonly [number, number]): number {
    if (value < min) {
      return min;
    }
    return value > max ? max : value;
  }

  test.prop([degrees, degrees])(
    "limits the yaw to YAW_RANGE and shows the share of it that the tilt allows",
    (yaw, pitch) => {
      const pose = cameraPose(yaw, pitch);
      expectClose(pose.yaw, limited(yaw, YAW_RANGE) * turnShare(tiltOf(pitch)) * DEGREE);
    },
  );

  test.prop([degrees])("shows no turn from above, so the text of the tables stays level", (yaw) => {
    expect(Math.abs(cameraPose(yaw, TOP_VIEW.pitch).yaw)).toBe(0);
  });

  test.prop([degrees, between(PITCH_RANGE[0], TILTED_VIEW.pitch)])(
    "shows the whole limited turn in the tilted view and below it",
    (yaw, pitch) => {
      expectClose(cameraPose(yaw, pitch).yaw, limited(yaw, YAW_RANGE) * DEGREE);
    },
  );

  test.prop([degrees, degrees])("limits the pitch to PITCH_RANGE", (yaw, pitch) => {
    const pose = cameraPose(yaw, pitch);
    expectClose(pose.pitch, limited(pitch, PITCH_RANGE) * DEGREE);
  });

  test.prop([degrees, degrees, degrees])(
    "the middle of the grid is at the same place of the picture for every yaw",
    (yaw, otherYaw, pitch) => {
      const here = placeOf(cameraPose(yaw, pitch), GRID_MIDDLE);
      const there = placeOf(cameraPose(otherYaw, pitch), GRID_MIDDLE);
      expectCloseVector(here, there);
    },
  );

  const anyAngle = fc.oneof(
    anyNumber(),
    fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
  );

  test.prop([anyAngle, anyAngle])("gives a finite pose for any numbers", (yaw, pitch) => {
    const pose = cameraPose(yaw, pitch);
    expect(finiteAll([...pose.target, pose.yaw, pose.pitch, pose.height])).toBe(true);
    expect(pose.height).toBeGreaterThan(0);
  });

  it("the middle of the grid is at TOP_VIEW.center at the angles of TOP_VIEW", () => {
    const pose = cameraPose(TOP_VIEW.yaw, TOP_VIEW.pitch);
    expectCloseVector(placeOf(pose, GRID_MIDDLE), TOP_VIEW.center);
  });

  it("the middle of the grid is at TILTED_VIEW.center at the angles of TILTED_VIEW", () => {
    const pose = cameraPose(TILTED_VIEW.yaw, TILTED_VIEW.pitch);
    expectCloseVector(placeOf(pose, GRID_MIDDLE), TILTED_VIEW.center);
  });

  test.prop([degrees])(
    "the middle of the grid stays at the center of a view for every yaw",
    (yaw) => {
      expectCloseVector(placeOf(cameraPose(yaw, TOP_VIEW.pitch), GRID_MIDDLE), TOP_VIEW.center);
      expectCloseVector(
        placeOf(cameraPose(yaw, TILTED_VIEW.pitch), GRID_MIDDLE),
        TILTED_VIEW.center,
      );
    },
  );

  test.prop([sane, degrees, degrees])(
    "the camera of the model has the angles of cameraPose, and the model keeps the limited angles for a drag",
    (p, yaw, pitch) => {
      const m = model({ ...p, yaw, pitch });
      expectClose(m.camera.yaw, limited(yaw, YAW_RANGE) * turnShare(tiltOf(pitch)) * DEGREE);
      expectClose(m.camera.pitch, limited(pitch, PITCH_RANGE) * DEGREE);
      // A drag starts from the angles that the person asked for, not from the share that shows.
      expectClose(m.turn.yaw, limited(yaw, YAW_RANGE));
      expectClose(m.turn.pitch, limited(pitch, PITCH_RANGE));
    },
  );

  // The camera of the steps goes from the view from above to the tilted view.
  const onTheWay = between(0, 1).map((k) => ({
    yaw: TOP_VIEW.yaw + (TILTED_VIEW.yaw - TOP_VIEW.yaw) * k,
    pitch: TOP_VIEW.pitch + (TILTED_VIEW.pitch - TOP_VIEW.pitch) * k,
  }));

  test.prop([small, onTheWay])(
    "the example of the steps has room in the views of the steps: the camera of the model is the plain camera",
    (p, angles) => {
      // The example of the steps has no change of the data. Base and day show in the view from above only.
      const example = { ...p, extraPilot: 0, extraFlight: 0, removeFlight: 0 };
      const byId = { ...example, ...angles, more: 0, baseOslo: 0, dayFri: 0 };
      const fromAbove = { ...example, yaw: TOP_VIEW.yaw, pitch: TOP_VIEW.pitch };
      for (const [params, plain] of [
        [byId, cameraPose(angles.yaw, angles.pitch)],
        [fromAbove, cameraPose(TOP_VIEW.yaw, TOP_VIEW.pitch)],
      ] as const) {
        const { camera } = model(params);
        expectCloseVector(camera.target, plain.target);
        expectClose(camera.height, plain.height);
      }
    },
  );

  /** The limits for the middle of a line of text, in hundredths of the picture height. */
  const TEXT_TOP = -47.4;
  const TEXT_BOTTOM = 47.4;

  test.prop([sane])(
    "each text of the picture is between the top and the bottom edge, for each turn, tilt and data",
    (p) => {
      const m = model(p);
      const outside = m.labels
        .filter((label) => label.strength > 0.01)
        .filter((label) => label.at[1] < TEXT_TOP - 1e-6 || label.at[1] > TEXT_BOTTOM + 1e-6)
        .map((label) => `${label.key} at ${label.at[1].toFixed(2)}`);
      expect(outside).toEqual([]);
    },
  );

  test.prop([small])(
    "the top of each post is below the top edge, with room for the number on it",
    (p) => {
      const m = model({ ...p, order: 0 });
      for (const box of allPosts(m)) {
        const top = placeOf(m.camera, [
          box.center[0],
          box.center[1],
          box.center[2] + box.size[2] / 2,
        ]);
        expect(top[1]).toBeGreaterThanOrEqual(TEXT_TOP + 4 - 1e-6);
      }
    },
  );
});

describe("turnShare", () => {
  it("is 0 from above and 1 in the tilted view", () => {
    expect(turnShare(0)).toBe(0);
    expect(turnShare(1)).toBe(1);
  });

  it("is 0 for the first half of the tilt: the grid stays straight while the text of the tables is near it", () => {
    expect(turnShare(0.5)).toBe(0);
  });

  test.prop([part, part])("does not fall when the tilt grows", (a, b) => {
    expect(turnShare(Math.max(a, b))).toBeGreaterThanOrEqual(turnShare(Math.min(a, b)));
  });

  test.prop([anyNumber()])("stays from 0 to 1 for any number", (tilt) => {
    expect(inUnit(turnShare(tilt))).toBe(true);
  });
});

describe("fittedPose", () => {
  const DEGREE = Math.PI / 180;
  const TEXT_TOP = -47.4;
  const TEXT_BOTTOM = 47.4;
  const yaws = fc.oneof(between(YAW_RANGE[0], YAW_RANGE[1]), fc.constantFrom(0, -22, -35, 35));
  const pitches = fc.oneof(between(PITCH_RANGE[0], PITCH_RANGE[1]), fc.constantFrom(90, 42, 20));
  const grid = fc.record({
    columns: fc.integer({ min: 1, max: 8 }),
    rows: fc.integer({ min: 1, max: 9 }),
  });
  const room = fc.record({
    below: between(0, 24),
    above: between(0, 12),
    left: between(0, 30),
    posts: fc.oneof(between(0, 4), fc.constant(0)),
  });

  test.prop([yaws, pitches, grid, room])(
    "the text around the grid and the tops of the posts are in the picture",
    (yaw, pitch, { columns, rows }, space) => {
      const pose = fittedPose(yaw, pitch, columns, rows, space);
      const slack = 1e-6;
      // The text of each pilot starts under the middle of the front edge of its column.
      for (let i = 0; i < columns; i += 1) {
        const front = placeOf(pose, [i + 0.5, 0, 0]);
        expect(front[1] + space.below).toBeLessThanOrEqual(TEXT_BOTTOM + slack);
      }
      // The title of flies is above the back edge.
      for (const x of [0, columns]) {
        const back = placeOf(pose, [x, rows, 0]);
        expect(back[1] - space.above).toBeGreaterThanOrEqual(TEXT_TOP - slack);
      }
      // A number can stand on the top of each post. A cell has a post left and a post right of its middle.
      for (let i = 0; i < columns; i += 1) {
        for (let j = 0; j < rows; j += 1) {
          for (const x of [0.34, 0.5, 0.66]) {
            const top = placeOf(pose, [i + x, j + 0.5, space.posts]);
            expect(top[1] - 4).toBeGreaterThanOrEqual(TEXT_TOP - slack);
          }
        }
      }
      // The text of flies ends at the left side of the grid. The picture is 16 to 9.
      for (const y of [0, rows]) {
        const left = placeOf(pose, [0, y, 0]);
        expect(left[0] - space.left).toBeGreaterThanOrEqual(-800 / 9);
      }
    },
  );

  test.prop([yaws, pitches, grid, room])(
    "has the angles of cameraPose, and never shows less than cameraPose",
    (yaw, pitch, { columns, rows }, space) => {
      const pose = fittedPose(yaw, pitch, columns, rows, space);
      const plain = cameraPose(yaw, pitch);
      expectClose(pose.yaw, plain.yaw);
      expectClose(pose.pitch, plain.pitch);
      expect(pose.height).toBeGreaterThanOrEqual(plain.height);
    },
  );

  test.prop([yaws, pitches, grid, room])(
    "moves the grid to the right only as far as the text at its left needs it",
    (yaw, pitch, { columns, rows }, space) => {
      const pose = fittedPose(yaw, pitch, columns, rows, space);
      const plain = cameraPose(yaw, pitch, pose.height / cameraPose(yaw, pitch).height);
      const corner: Vec3 = [columns, rows, space.posts];
      const moved = placeOf(pose, corner)[0] - placeOf(plain, corner)[0];
      const left = Math.min(...[0, rows].map((y) => placeOf(pose, [0, y, 0])[0])) - space.left;
      if (Math.abs(moved) > 1e-6) {
        // The text is then exactly at the margin of the left edge.
        expect(moved).toBeGreaterThan(0);
        expectClose(left, -88.4, 1e-6);
      }
    },
  );

  it("is the pose of cameraPose when the grid needs no more room", () => {
    const free = { below: 0, above: 0, left: 0, posts: 0 };
    for (const view of [TOP_VIEW, TILTED_VIEW]) {
      expect(fittedPose(view.yaw, view.pitch, 5, 6, free)).toEqual(
        cameraPose(view.yaw, view.pitch),
      );
    }
  });

  it("shows more for a grid that is too long for the picture", () => {
    const free = { below: 0, above: 0, left: 0, posts: 0 };
    const pose = fittedPose(0, 90, 5, 40, free);
    expect(pose.height).toBeGreaterThan(cameraPose(0, 90).height);
    expectClose(pose.yaw, 0 * DEGREE);
  });

  const anyAngle = fc.oneof(
    anyNumber(),
    fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
  );

  test.prop([anyAngle, anyAngle, grid, room])(
    "gives a finite pose for any angles",
    (yaw, pitch, { columns, rows }, space) => {
      const pose = fittedPose(yaw, pitch, columns, rows, space);
      expect(finiteAll([...pose.target, pose.yaw, pose.pitch, pose.height])).toBe(true);
      expect(pose.height).toBeGreaterThan(0);
    },
  );
});

describe("tiltOf", () => {
  const pitch = fc.oneof(real(400), between(PITCH_RANGE[0], PITCH_RANGE[1]));

  it("is 0 at the pitch of TOP_VIEW and 1 at the pitch of TILTED_VIEW", () => {
    expect(tiltOf(TOP_VIEW.pitch)).toBe(0);
    expect(tiltOf(TILTED_VIEW.pitch)).toBe(1);
  });

  test.prop([real(400)])("is 1 below the pitch of TILTED_VIEW", (angle) => {
    fc.pre(angle <= TILTED_VIEW.pitch);
    expect(tiltOf(angle)).toBe(1);
  });

  test.prop([pitch, pitch])("does not fall when the pitch falls", (a, b) => {
    expect(tiltOf(Math.min(a, b))).toBeGreaterThanOrEqual(tiltOf(Math.max(a, b)));
  });

  test.prop([anyNumber()])("stays from 0 to 1 for any number", (angle) => {
    expect(inUnit(tiltOf(angle))).toBe(true);
  });
});

describe("heights of the posts", () => {
  /** The picture parameters of a case. The cells are at their places of order = 0. */
  function standing(base: Params, changes: Partial<Params>): Params {
    return { ...base, order: 0, large: 0, ...changes };
  }

  /**
   * What is wrong if the bar is not on top of the two posts. Seen from above,
   * the middle of the bar is between the two posts. And the bar is at the top
   * of each post: not farther from the top than half of the height of the post.
   * The test does not use the size of the bar, which is a matter of the style.
   */
  function barOnPosts(bar: Box | undefined, posts: readonly Box[]): string[] {
    if (bar === undefined) {
      return ["there is no bar"];
    }
    const slack = 1e-9;
    const wrong: string[] = [];
    for (const axis of [0, 1] as const) {
      const places = posts.map((post) => post.center[axis]);
      const at = bar.center[axis];
      if (at < Math.min(...places) - slack || at > Math.max(...places) + slack) {
        wrong.push(`the bar is not between the two posts on the axis ${axis}`);
      }
    }
    for (const post of posts) {
      const top = post.center[2] + post.size[2] / 2;
      if (Math.abs(bar.center[2] - top) > top / 2) {
        wrong.push(
          `the bar at the height ${bar.center[2]} is not at the top of the ${post.tone} post`,
        );
      }
    }
    return wrong;
  }

  const idOrNothing = fc.record({ idMatch: flag, any: flag, negate: flag });
  const oneConstant = fc.record({
    attribute: fc.constantFrom("base", "day"),
    any: flag,
    negate: flag,
  });
  const twoOrThree = fc
    .record({ idMatch: flag, baseOslo: flag, dayFri: flag, any: flag, negate: flag })
    .filter((recipe) => partsOf(recipe) >= 2);

  test.prop([sane, idOrNothing])(
    "no part or only pilot.id = flies.id: each cell has a post for each of its two ids",
    (base, recipe) => {
      const p = standing(base, { ...recipe, baseOslo: 0, dayFri: 0, posts: 1, sift: 0 });
      const { pilots, flies } = tablesOf(p);
      const m = model(p);
      pilots.forEach((pilot, i) => {
        flies.forEach((row, j) => {
          const boxes = m.boxes.filter((box) => inSquare(box, i, j));
          const ofPilot = boxes.filter(
            (box) => box.tone === "pilot" && isClose(box.size[2], pilot.id * HEIGHT_PER_ID),
          );
          const ofFlies = boxes.filter(
            (box) => box.tone === "flies" && isClose(box.size[2], row.id * HEIGHT_PER_ID),
          );
          expect(ofPilot.length, `pilot post of the cell ${i},${j}`).toBeGreaterThanOrEqual(1);
          expect(ofFlies.length, `flies post of the cell ${i},${j}`).toBeGreaterThanOrEqual(1);
        });
      });
    },
  );

  test.prop([sane, oneConstant])(
    "only base or only day: one post for each cell, and its height tells the value",
    (base, { attribute, any, negate }) => {
      const recipe = {
        idMatch: 0,
        baseOslo: attribute === "base" ? 1 : 0,
        dayFri: attribute === "day" ? 1 : 0,
      };
      const p = standing(base, { ...recipe, any, negate, posts: 1, sift: 0 });
      const { pilots, flies } = tablesOf(p);
      const m = model(p);
      const seen: { readonly value: string; readonly height: number }[] = [];
      pilots.forEach((pilot, i) => {
        flies.forEach((row, j) => {
          const posts = postsOf(m, i, j);
          expect(posts, `posts of the cell ${i},${j}`).toHaveLength(1);
          seen.push({
            value: attribute === "base" ? pilot.base : row.day,
            height: posts[0]?.size[2] ?? Number.NaN,
          });
        });
      });
      // No post stands outside of the cells.
      expect(allPosts(m)).toHaveLength(pilots.length * flies.length);
      // Equal values have equal heights, and different values have different heights.
      const wrong: string[] = [];
      for (const a of seen) {
        for (const b of seen) {
          if (isClose(a.height, b.height) !== (a.value === b.value)) {
            wrong.push(`${a.value} ${a.height} and ${b.value} ${b.height}`);
          }
        }
      }
      expect(wrong).toEqual([]);
    },
  );

  test.prop([sane, oneConstant])(
    "only base or only day, after the test: the cells that fail have no post",
    (base, { attribute, any, negate }) => {
      const recipe = {
        idMatch: 0,
        baseOslo: attribute === "base" ? 1 : 0,
        dayFri: attribute === "day" ? 1 : 0,
      };
      const p = standing(base, { ...recipe, any, negate, posts: 1, sift: 1 });
      const { pilots, flies } = tablesOf(p);
      const m = model(p);
      pilots.forEach((pilot, i) => {
        flies.forEach((row, j) => {
          const expected = passes(p, pilot, row) ? 1 : 0;
          expect(postsOf(m, i, j), `posts of the cell ${i},${j}`).toHaveLength(expected);
        });
      });
    },
  );

  test.prop([sane, twoOrThree, fc.oneof(part, anyNumber())])(
    "two or three parts: no post at all, for any value of posts",
    (base, recipe, posts) => {
      expect(allPosts(model({ ...base, ...recipe, posts }))).toEqual([]);
    },
  );

  test.prop([sane])("with posts = 0 there is no post", (base) => {
    // The case of the next test is not in this test.
    const exactIdMatch = base.idMatch === 1 && partsOf(base) === 1 && base.negate === 0;
    fc.pre(!(exactIdMatch && base.spot > 0));
    expect(allPosts(model({ ...base, posts: 0 }))).toEqual([]);
  });

  test.prop([sane, between(0.2, 1)])(
    "with posts = 0 there is no post while the pilots without a flight are marked",
    (base, spot) => {
      const recipe = { idMatch: 1, baseOslo: 0, dayFri: 0, negate: 0 };
      expect(allPosts(model({ ...base, ...recipe, large: 0, posts: 0, spot }))).toEqual([]);
    },
  );

  test.prop([sane, flag])(
    "exactly pilot.id = flies.id, after the test: two level posts and one bar for each kept cell",
    (base, any) => {
      const recipe = { idMatch: 1, baseOslo: 0, dayFri: 0, negate: 0, any };
      const p = standing(base, { ...recipe, posts: 1, sift: 1, spot: 0 });
      const { pilots, flies } = tablesOf(p);
      const m = model(p);
      const bars = m.boxes.filter((box) => box.tone === "test");
      let kept = 0;
      pilots.forEach((pilot, i) => {
        flies.forEach((row, j) => {
          const name = `the cell ${i},${j}`;
          const posts = postsOf(m, i, j);
          const barsHere = bars.filter(
            (box) =>
              box.center[0] > i &&
              box.center[0] < i + 1 &&
              box.center[1] > j &&
              box.center[1] < j + 1,
          );
          if (pilot.id === row.id) {
            kept += 1;
            expect(posts, name).toHaveLength(2);
            expect(posts.map((box) => box.tone).sort(), name).toEqual(["flies", "pilot"]);
            expectClose(posts[0]?.size[2] ?? Number.NaN, posts[1]?.size[2] ?? Number.NaN);
            expect(barsHere, name).toHaveLength(1);
            expect(barOnPosts(barsHere[0], posts), name).toEqual([]);
          } else {
            expect(posts, name).toHaveLength(0);
            expect(barsHere, name).toHaveLength(0);
          }
        });
      });
      expect(bars).toHaveLength(kept);
    },
  );
});
