/**
 * The geometry and all numbers of the scene "Join with lines".
 *
 * A join is a set of pairs. Here a pair is a line between a row of pilot and a
 * row of flies. The same line then becomes a row of the result (its two ends
 * come together), or a cell of the grid (it bends at a right angle, and the
 * cell is at its corner).
 *
 * Places are in hundredths of the picture height: from the middle, x to the
 * right and y down. The camera looks straight down and shows 100 units of
 * height, so a place [x, y] of the picture is the point [x, -y, 0] of the scene.
 *
 * Pure: no graphics, no DOM.
 */
import type { OrbitPose } from "../../math/camera";
import {
  BASE_OSLO,
  type Database,
  database,
  FLIES_ATTRIBUTES,
  FLIGHT_SLOTS,
  type Flight,
  fliesRelation,
  ID_MATCH,
  NAMES,
  OSLO,
  PILOT_ATTRIBUTES,
  PILOT_SLOTS,
  type Pilot,
  pilotRelation,
} from "../../math/examples/flights";
import { clamp, mix, places, smooth, staggered, unit } from "../../math/motion";
import { type Condition, holds, join, product } from "../../math/relation";
import type { Vec3 } from "../../math/vec3";
import { between, type Place, path, shifted, strip } from "./path";

export type { Place } from "./path";

export type Params = {
  /** From 0 to 1: the operator ⋈ and its condition are there, and each row has a dot for its lines. */
  readonly operator: number;
  /** From 0 to 1: how far the test has run over the rows of flies. Each row draws its line. */
  readonly draw: number;
  /** From 0 to 1: the mark on the rows of pilot without a line. */
  readonly spot: number;
  /** From 0 to 1: the tables move up and make room for the result. */
  readonly room: number;
  /** From 0 to 1: how far the lines have become rows of the result. */
  readonly fold: number;
  /** From 0 to 1: how far the tables and lines have become a grid. */
  readonly grid: number;
  /** From 0 to 1: the lines of the pairs that fail are also there. */
  readonly every: number;
  /** 0: the condition is pilot.id = flies.id. 1: it is base = "Oslo". */
  readonly oslo: number;
  /** The order of the rows. 0: sorted by id. Each next whole number is another fixed order. */
  readonly order: number;
  /** 1: the pilot Fay is in the table pilot. */
  readonly extraPilot: number;
  /** 1: the table flies has a row for Chen. */
  readonly extraFlight: number;
  /** 1: the row of flies of Bo is removed. */
  readonly removeFlight: number;
  /** The pilot that is pointed at: its slot in PILOT_SLOTS, or -1 for none. */
  readonly pickP: number;
  /** The row of flies that is pointed at: its slot in FLIGHT_SLOTS, or -1 for none. */
  readonly pickF: number;
  /** The answer of the person, or -1 for none. */
  readonly guess: number;
};

/** What a color means. The view gives each tone its token. */
export type Tone = "pilot" | "flies" | "test" | "result" | "line" | "muted" | "text";

export interface Box {
  readonly center: Vec3;
  readonly size: Vec3;
  readonly tone: Tone;
  /** From 0 to 1. 0: the full color. 1: the color of the background. */
  readonly fade: number;
}

export interface Line {
  readonly key: string;
  readonly points: readonly Place[];
  readonly width: number;
  readonly tone: Tone;
  readonly strength: number;
}

export interface Dot {
  readonly key: string;
  readonly at: Place;
  readonly radius: number;
  readonly tone: Tone;
  readonly strength: number;
  readonly hollow: boolean;
}

export interface Label {
  readonly key: string;
  readonly at: Place;
  readonly anchor: "start" | "middle" | "end";
  readonly text: string;
  readonly tone: Tone;
  readonly style: "value" | "name" | "title" | "count" | "note" | "big";
  /** From 0 (not visible) to 1. */
  readonly strength: number;
  /** True: this text is pointed at. */
  readonly strong: boolean;
}

/** An area of the picture that the person can click, and the values that a click sets. */
export interface Area {
  readonly key: string;
  readonly corners: readonly Place[];
  readonly label: string;
  readonly pressed: boolean;
  readonly set: Partial<Params>;
}

export interface Counts {
  readonly pilots: number;
  readonly flights: number;
  /** All pairs of a row of pilot and a row of flies: the size of the product. */
  readonly pairs: number;
  /** The pairs that pass the condition. Each is one line. */
  readonly lines: number;
  /** The pairs that fail. */
  readonly failing: number;
  /** The size of the result of the join. */
  readonly tuples: number;
  readonly attributes: number;
}

/** What the person points at, and the lines that belong to it. */
export interface Picked {
  readonly pilot: Pilot | null;
  readonly flight: Flight | null;
  readonly lines: number;
}

export interface Model {
  readonly camera: OrbitPose;
  readonly boxes: readonly Box[];
  readonly lines: readonly Line[];
  readonly dots: readonly Dot[];
  readonly labels: readonly Label[];
  readonly areas: readonly Area[];
  readonly condition: "id" | "oslo";
  readonly counts: Counts;
  /** The names of the pilots without a line, in the order of the ids. */
  readonly missing: readonly string[];
  /** The names of the pilots with more than one line, in the order of the ids. */
  readonly repeated: readonly string[];
  readonly picked: Picked;
}

/** The largest value of `order`. Each whole number up to it is one fixed order of the rows. */
export const ORDER_MAX = 3;

// ---- Layout ---------------------------------------------------------------

const CAMERA: OrbitPose = { target: [0, 0, 0], yaw: 0, pitch: Math.PI / 2, height: 100 };

/** Where each value of a row is, from the dot of the row. The text of flies starts beside its dot. */
const PILOT_COLUMNS = [-52, -38, -23, -7] as const;
const FLIES_COLUMNS = [5.5, 21, 36] as const;
const PILOT_DOT = -21;
const FLIES_DOT = 35;
/** The middle between the two tables. */
const GAP_MIDDLE = 7;

interface Rows {
  readonly title: number;
  readonly names: number;
  readonly top: number;
  readonly step: number;
}

/** The two tables alone in the picture, and the two tables above their result. */
const ROOMY: Rows = { title: -33.5, names: -25.5, top: -18, step: 7.2 };
const COMPACT: Rows = { title: -44.5, names: -38.7, top: -33, step: 5.4 };

/** The result: the two halves of a row, with a short line between them. */
const RESULT = { pilotDot: 5, fliesDot: 9.5, names: 7, top: 12.8, step: 5.4 } as const;

/** The grid: the last column and the first row stay at their places when a row is added. */
const GRID = { right: 23, top: -32, step: 10, title: -44.5, names: -38.7 } as const;
/** From the last row of the grid down to the dots of the pilots, and from there to their values. */
const BELOW_GRID = { dot: 8, id: 4, name: 8.6 } as const;

/** The part of a place in the grid that the cell fills. */
const CELL = 0.82;
const EDGE = 0.35;

// ---- Strength of the parts ------------------------------------------------

/** What the picture is not about now. */
const QUIET_TEXT = 0.35;
const QUIET_LINE = 0.2;
/** The line of a pair that fails. */
const FAIL = { strength: 0.75, width: 0.28 } as const;
const PASS_WIDTH = 0.75;
/** Halfway between a table and the result, the text of a row is weak, because it passes over other rows. */
const ON_THE_WAY = 0.25;
/** The place of a line that became a row of the result. */
const TRACE = 0.45;
/** The lines in the grid: they show how to read a cell, but the cells are the picture. */
const IN_GRID = 0.55;

// ---- Setup ----------------------------------------------------------------

/** A pair of a row of pilot and a row of flies: the unit of the picture. */
interface Pair {
  readonly i: number;
  readonly j: number;
  readonly passes: boolean;
  /** The row of the result. -1 for a pair that fails. */
  readonly rank: number;
}

interface Setup {
  readonly params: Params;
  readonly db: Database;
  readonly condition: Condition;
  readonly pilotPlace: readonly number[];
  readonly flightPlace: readonly number[];
  readonly pilotSlots: readonly number[];
  readonly flightSlots: readonly number[];
  readonly pairs: readonly Pair[];
  readonly passing: readonly Pair[];
  /** Indices in the tables of the data, or -1. */
  readonly pickP: number;
  readonly pickF: number;
  /**
   * The parts of the change to a grid. First each row of pilot steps to its
   * column, so the rows are like stairs. Then the columns drop to one height
   * and the rows of flies get the distance of the grid. Then the lines bend and
   * the cells come.
   */
  readonly step: number;
  readonly turn: number;
  readonly bend: number;
  readonly cells: number;
  readonly room: number;
}

function whole(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? clamp(Math.round(value), min, max) : min;
}

function setupOf(params: Params): Setup {
  const db = database({
    extraPilot: params.extraPilot >= 0.5,
    extraFlight: params.extraFlight >= 0.5,
    removeFlight: params.removeFlight >= 0.5,
  });
  const order = whole(params.order, 0, ORDER_MAX);
  const flightPlace = places(db.flights.length, order);

  const condition = params.oslo >= 0.5 ? BASE_OSLO : ID_MATCH;
  const { attributes } = product(pilotRelation([]), fliesRelation([]), NAMES);
  const passes = (p: Pilot, f: Flight): boolean =>
    holds(condition, attributes, [p.id, p.name, p.base, p.hours, f.id, f.code, f.day]);
  const all = db.pilots.flatMap((p, i) =>
    db.flights.map((f, j) => ({ i, j, passes: passes(p, f) })),
  );
  // The rows of the result have the order of their rows in flies.
  const sorted = all
    .filter((pair) => pair.passes)
    .sort((a, b) => (flightPlace[a.j] ?? 0) - (flightPlace[b.j] ?? 0));
  const pairs = all.map((pair) => ({ ...pair, rank: sorted.indexOf(pair) }));

  const pilotSlots = db.pilots.map((pilot) => PILOT_SLOTS.indexOf(pilot));
  const flightSlots = db.flights.map((flight) => FLIGHT_SLOTS.indexOf(flight));
  const grid = unit(params.grid);
  return {
    params,
    db,
    condition,
    pilotPlace: places(db.pilots.length, order),
    flightPlace,
    pilotSlots,
    flightSlots,
    pairs,
    passing: pairs.filter((pair) => pair.passes),
    // A slot that is not in the data now points at nothing.
    pickP: pilotSlots.indexOf(whole(params.pickP, -1, PILOT_SLOTS.length - 1)),
    pickF: flightSlots.indexOf(whole(params.pickF, -1, FLIGHT_SLOTS.length - 1)),
    step: smooth(grid / 0.35),
    turn: smooth((grid - 0.25) / 0.35),
    bend: smooth((grid - 0.4) / 0.4),
    cells: smooth((grid - 0.7) / 0.3),
    room: unit(params.room),
  };
}

// ---- What the person points at --------------------------------------------

function pointsAtSomething(s: Setup): boolean {
  return s.pickP >= 0 || s.pickF >= 0;
}

/** True if the pair belongs to each row that is pointed at. Without such a row, true for each pair. */
function belongs(s: Setup, pair: Pair): boolean {
  return (s.pickP < 0 || s.pickP === pair.i) && (s.pickF < 0 || s.pickF === pair.j);
}

/** True if the row is pointed at, or if a line goes from it to the row that is pointed at. */
function pilotIsActive(s: Setup, i: number): boolean {
  return s.pickP === i || s.passing.some((pair) => pair.i === i && belongs(s, pair));
}

function flightIsActive(s: Setup, j: number): boolean {
  return s.pickF === j || s.passing.some((pair) => pair.j === j && belongs(s, pair));
}

function hasLine(s: Setup, i: number): boolean {
  return s.passing.some((pair) => pair.i === i);
}

/** The strength of a row of pilot: less if the picture is about other rows. */
function pilotStrength(s: Setup, i: number): number {
  if (pointsAtSomething(s)) {
    return pilotIsActive(s, i) ? 1 : QUIET_TEXT;
  }
  return hasLine(s, i) ? mix(1, QUIET_TEXT, spotOf(s)) : 1;
}

function flightStrength(s: Setup, j: number): number {
  if (pointsAtSomething(s)) {
    return flightIsActive(s, j) ? 1 : QUIET_TEXT;
  }
  return mix(1, QUIET_TEXT, spotOf(s));
}

/** The strength of a line, a cell, or a row of the result. */
function pairStrength(s: Setup, pair: Pair, quiet: number): number {
  if (pointsAtSomething(s)) {
    return belongs(s, pair) ? 1 : quiet;
  }
  return mix(1, quiet, spotOf(s));
}

/** From 0 to 1: how much the picture is about the pilots without a line. 0 if there are none. */
function spotOf(s: Setup): number {
  return s.db.pilots.every((_, i) => hasLine(s, i)) ? 0 : unit(s.params.spot);
}

// ---- Places ---------------------------------------------------------------

/** The rows of the two tables at this moment, before the change to a grid. */
function rowsOf(s: Setup): Rows {
  return {
    title: mix(ROOMY.title, COMPACT.title, s.room),
    names: mix(ROOMY.names, COMPACT.names, s.room),
    top: mix(ROOMY.top, COMPACT.top, s.room),
    step: mix(ROOMY.step, COMPACT.step, s.room),
  };
}

function rowHeight(s: Setup, place: number): number {
  const rows = rowsOf(s);
  return rows.top + place * rows.step;
}

function gridColumn(s: Setup, place: number): number {
  return GRID.right - (s.db.pilots.length - 1 - place) * GRID.step;
}

function gridRow(place: number): number {
  return GRID.top + place * GRID.step;
}

/** The height of the dots of the pilots in the grid. */
function gridFoot(s: Setup): number {
  return gridRow(s.db.flights.length - 1) + BELOW_GRID.dot;
}

function pilotDot(s: Setup, i: number): Place {
  const place = s.pilotPlace[i] ?? i;
  return [
    mix(PILOT_DOT, gridColumn(s, place), s.step),
    mix(rowHeight(s, place), gridFoot(s), s.turn),
  ];
}

function fliesDot(s: Setup, j: number): Place {
  const place = s.flightPlace[j] ?? j;
  return [FLIES_DOT, mix(rowHeight(s, place), gridRow(place), s.turn)];
}

/** The place of the value k of a row of pilot: beside its dot, and below it in the grid. */
function pilotText(s: Setup, i: number, k: number): Place {
  const beside: Place = [PILOT_COLUMNS[k] ?? 0, 0];
  const below: Place = [0, k === 0 ? BELOW_GRID.id : BELOW_GRID.name];
  return shifted(pilotDot(s, i), ...between(beside, below, s.step));
}

/** The grid has room for the id and the name. The other values go away. */
function pilotTextKept(s: Setup, k: number): number {
  return k <= 1 ? 1 : 1 - unit(s.step * 2.5);
}

/** The center of the cell of a pair. */
function cellCenter(s: Setup, pair: Pair): Place {
  return [gridColumn(s, s.pilotPlace[pair.i] ?? pair.i), gridRow(s.flightPlace[pair.j] ?? pair.j)];
}

/** From 0 to 1: how far the line of a pair has become a row of the result. The lines go one after the other. */
function folded(s: Setup, pair: Pair): number {
  if (!pair.passes) {
    return 0;
  }
  return smooth(staggered(s.params.fold, pair.rank, s.passing.length, 2.5));
}

/** The two ends of the line of a pair: at the two rows, or in the row of the result. */
function endsOf(s: Setup, pair: Pair, k: number): readonly [Place, Place] {
  const height = RESULT.top + pair.rank * RESULT.step;
  return [
    between(pilotDot(s, pair.i), [RESULT.pilotDot, height], k),
    between(fliesDot(s, pair.j), [RESULT.fliesDot, height], k),
  ];
}

function pathOf(s: Setup, [a, b]: readonly [Place, Place]): readonly Place[] {
  return path(a, b, s.bend);
}

// ---- The test runs --------------------------------------------------------

/** From 0 to 1: how far the test of the row j of flies has run. The rows go from the top down. */
function tested(s: Setup, j: number): number {
  const place = s.flightPlace[j] ?? j;
  return staggered(s.params.draw, place, s.db.flights.length);
}

/** The lines from a row of flies to all rows of pilot: they come, and then the ones that fail go away. */
function tryStrength(progress: number): number {
  return smooth(progress / 0.25) * (1 - smooth((progress - 0.5) / 0.3));
}

function drawnStrength(progress: number): number {
  return smooth((progress - 0.5) / 0.3);
}

/** The row of flies that is tested now, or -1. */
function rowInTest(s: Setup): number {
  return s.db.flights.findIndex((_, j) => {
    const progress = tested(s, j);
    return progress > 0 && progress < 1;
  });
}

// ---- Parts of the picture -------------------------------------------------

function label(
  key: string,
  at: Place,
  text: string,
  tone: Tone,
  style: Label["style"],
  more: Partial<Pick<Label, "anchor" | "strength" | "strong">> = {},
): Label {
  return { key, at, text, tone, style, anchor: "middle", strength: 1, strong: false, ...more };
}

function linesOf(s: Setup): Line[] {
  const failing = s.pairs
    .filter((pair) => !pair.passes)
    .map((pair): Line => {
      const strength = clamp(unit(s.params.every) + tryStrength(tested(s, pair.j)), 0, 1);
      return {
        key: `fail-${pair.i}-${pair.j}`,
        points: pathOf(s, endsOf(s, pair, 0)),
        width: FAIL.width,
        tone: "muted",
        strength: FAIL.strength * strength * pairStrength(s, pair, QUIET_LINE),
      };
    });
  const traces = s.passing.map(
    (pair): Line => ({
      key: `trace-${pair.i}-${pair.j}`,
      points: pathOf(s, endsOf(s, pair, 0)),
      width: FAIL.width,
      tone: "test",
      strength: TRACE * unit(folded(s, pair) * 4) * pairStrength(s, pair, QUIET_LINE),
    }),
  );
  const passing = s.passing.map((pair): Line => {
    const progress = tested(s, pair.j);
    const drawn = drawnStrength(progress);
    return {
      key: `pass-${pair.i}-${pair.j}`,
      points: pathOf(s, endsOf(s, pair, folded(s, pair))),
      width: mix(FAIL.width, PASS_WIDTH, drawn),
      // A line gets its color when the test finds that the pair passes.
      tone: progress <= 0.5 ? "muted" : "test",
      strength:
        clamp(Math.max(drawn, FAIL.strength * tryStrength(progress)), 0, 1) *
        mix(1, IN_GRID, s.cells) *
        pairStrength(s, pair, QUIET_LINE),
    };
  });
  return [...failing, ...traces, ...passing].filter((line) => line.strength > 0);
}

function dotsOf(s: Setup): Dot[] {
  const there = unit(s.params.operator);
  if (there === 0) {
    return [];
  }
  const all = unit(s.params.draw) === 1;
  return [
    ...s.db.pilots.map(
      (_, i): Dot => ({
        key: `pilot-${s.pilotSlots[i]}`,
        at: pilotDot(s, i),
        radius: 0.9,
        tone: "pilot",
        strength: there * pilotStrength(s, i),
        // A row without a line keeps an empty dot.
        hollow: all && !hasLine(s, i),
      }),
    ),
    ...s.db.flights.map(
      (_, j): Dot => ({
        key: `flies-${s.flightSlots[j]}`,
        at: fliesDot(s, j),
        radius: 0.9,
        tone: "flies",
        strength: there * flightStrength(s, j),
        hollow: false,
      }),
    ),
  ];
}

/** Four thin boxes around a cell. */
function frame([x, y]: Place, size: number, tone: Tone, fade: number, level: number): Box[] {
  const half = size / 2;
  const along = (dy: number): Box => ({
    center: [x, -y + dy, level],
    size: [size + EDGE, EDGE, 0.01],
    tone,
    fade,
  });
  const up = (dx: number): Box => ({
    center: [x + dx, -y, level],
    size: [EDGE, size - EDGE, 0.01],
    tone,
    fade,
  });
  return [along(half), along(-half), up(half), up(-half)];
}

function boxesOf(s: Setup): Box[] {
  if (s.cells <= 0) {
    return [];
  }
  const size = GRID.step * CELL;
  return s.pairs.flatMap((pair) => {
    const center = cellCenter(s, pair);
    const [x, y] = center;
    if (!pair.passes) {
      return frame(center, size, "line", 1 - s.cells, 0);
    }
    const fade = 1 - s.cells * pairStrength(s, pair, QUIET_TEXT);
    const half = (tone: Tone, side: number): Box => ({
      center: [x + (side * size) / 4, -y, 0],
      size: [size / 2, size, 0.01],
      tone,
      fade,
    });
    return [half("pilot", -1), half("flies", 1), ...frame(center, size, "result", fade, 0.02)];
  });
}

/** The title and the names of the attributes of the two tables. */
function headLabels(s: Setup): Label[] {
  const rows = rowsOf(s);
  const title = mix(rows.title, GRID.title, s.turn);
  const names = mix(rows.names, GRID.names, s.turn);
  const foot = gridFoot(s);
  const beside = gridColumn(s, 0) - GRID.step;
  // The words of pilot go away on one side of the picture and come back on the other.
  const there = (2 * s.turn - 1) ** 2;
  return [
    label(
      "title-pilot",
      between(
        [PILOT_DOT - 30, rows.title],
        [beside - 11, foot + (BELOW_GRID.id + BELOW_GRID.name) / 2],
        s.turn,
      ),
      "pilot",
      "pilot",
      "title",
      { strength: there },
    ),
    label("title-flies", [FLIES_DOT + 21, title], "flies", "flies", "title"),
    ...PILOT_ATTRIBUTES.map((name, k) =>
      label(
        `name-pilot-${name}`,
        between(
          [PILOT_DOT + (PILOT_COLUMNS[k] ?? 0), rows.names],
          [beside, foot + (k === 0 ? BELOW_GRID.id : BELOW_GRID.name)],
          s.turn,
        ),
        name,
        "pilot",
        "name",
        { strength: there * pilotTextKept(s, k) },
      ),
    ),
    ...FLIES_ATTRIBUTES.map((name, k) =>
      label(
        `name-flies-${name}`,
        [FLIES_DOT + (FLIES_COLUMNS[k] ?? 0), names],
        name,
        "flies",
        "name",
      ),
    ),
  ];
}

/** The operator between the two tables, and its condition. While a row of flies is tested, its id is in the condition. */
function operatorLabels(s: Setup): Label[] {
  const strength = unit(s.params.operator);
  if (strength === 0) {
    return [];
  }
  const rows = rowsOf(s);
  const height = mix(rows.names, GRID.title, s.turn);
  const row = s.db.flights[rowInTest(s)];
  const [left, right, tone]: readonly [string, string, Tone] =
    s.condition === BASE_OSLO
      ? ["base", `“${OSLO}”`, "test"]
      : ["pilot.id", row === undefined ? "flies.id" : String(row.id), "flies"];
  return [
    label("operator", [GAP_MIDDLE, rows.title], "⋈", "test", "big", {
      strength: strength * (1 - unit(s.step * 2)),
    }),
    label("condition-left", [GAP_MIDDLE - 2.6, height], left, "pilot", "value", {
      anchor: "end",
      strength,
    }),
    label("condition-sign", [GAP_MIDDLE, height], "=", "test", "value", { strength }),
    label("condition-right", [GAP_MIDDLE + 2.6, height], right, tone, "value", {
      anchor: "start",
      strength,
      strong: row !== undefined,
    }),
  ];
}

const pilotValues = (pilot: Pilot): readonly string[] =>
  [pilot.id, pilot.name, pilot.base, pilot.hours].map(String);
const flightValues = (flight: Flight): readonly string[] =>
  [flight.id, flight.code, flight.day].map(String);

function rowLabels(s: Setup): Label[] {
  const inTest = rowInTest(s);
  return [
    ...s.db.pilots.flatMap((pilot, i) =>
      pilotValues(pilot).map((text, k) =>
        label(`pilot-${s.pilotSlots[i]}-${k}`, pilotText(s, i, k), text, "pilot", "value", {
          strength: pilotStrength(s, i) * pilotTextKept(s, k),
          strong: s.pickP === i,
        }),
      ),
    ),
    ...s.db.flights.flatMap((flight, j) =>
      flightValues(flight).map((text, k) =>
        label(
          `flies-${s.flightSlots[j]}-${k}`,
          shifted(fliesDot(s, j), FLIES_COLUMNS[k] ?? 0, 0),
          text,
          "flies",
          "value",
          { strength: flightStrength(s, j), strong: s.pickF === j || inTest === j },
        ),
      ),
    ),
  ];
}

/** The rows of the result. Each is a copy of the two rows at the ends of its line. */
function resultLabels(s: Setup): Label[] {
  const started = unit(unit(s.params.fold) * 8);
  if (started === 0) {
    return [];
  }
  const heads = [
    ...PILOT_ATTRIBUTES.map((name, k) =>
      label(
        `result-pilot-${name}`,
        [RESULT.pilotDot + (PILOT_COLUMNS[k] ?? 0), RESULT.names],
        name === "id" ? "pilot.id" : name,
        "pilot",
        "name",
        { strength: started },
      ),
    ),
    ...FLIES_ATTRIBUTES.map((name, k) =>
      label(
        `result-flies-${name}`,
        [RESULT.fliesDot + (FLIES_COLUMNS[k] ?? 0), RESULT.names],
        name === "id" ? "flies.id" : name,
        "flies",
        "name",
        { strength: started },
      ),
    ),
  ];
  const rows = s.passing.flatMap((pair) => {
    const k = folded(s, pair);
    const pilot = s.db.pilots[pair.i];
    const flight = s.db.flights[pair.j];
    if (k === 0 || pilot === undefined || flight === undefined) {
      return [];
    }
    const [left, right] = endsOf(s, pair, k);
    const way = mix(ON_THE_WAY, 1, (2 * k - 1) ** 6);
    const more = {
      strength: way * pairStrength(s, pair, QUIET_TEXT),
      strong: pointsAtSomething(s) && belongs(s, pair),
    };
    const key = `result-${s.pilotSlots[pair.i]}-${s.flightSlots[pair.j]}`;
    return [
      ...pilotValues(pilot).map((text, c) =>
        label(
          `${key}-p${c}`,
          shifted(left, PILOT_COLUMNS[c] ?? 0, 0),
          text,
          "pilot",
          "value",
          more,
        ),
      ),
      ...flightValues(flight).map((text, c) =>
        label(
          `${key}-f${c}`,
          shifted(right, FLIES_COLUMNS[c] ?? 0, 0),
          text,
          "flies",
          "value",
          more,
        ),
      ),
    ];
  });
  return [...heads, ...rows];
}

/** "1 line", "6 lines". */
function counted(n: number, one: string): string {
  return `${n} ${one}${n === 1 ? "" : "s"}`;
}

function countLabels(s: Setup, counts: Counts, picked: Picked): Label[] {
  const drawn = s.passing.filter((pair) => tested(s, pair.j) >= 0.65).length;
  const some = pointsAtSomething(s);
  /** With a row that is pointed at: how many of all things belong to it. */
  const of = (n: number, one: string): string =>
    some ? `${picked.lines} of ${counted(n, one)}` : counted(n, one);
  const started = smooth(unit(s.params.draw) * 8);
  const result = unit(unit(s.params.fold) * 3 - 2);
  const last = Math.max(s.db.pilots.length, s.db.flights.length) - 1;
  const place = between([GAP_MIDDLE, rowHeight(s, last) + 9.5], [-69, 26], s.room);
  const guess = whole(s.params.guess, -1, 99);
  return [
    label("count-lines", place, of(drawn, "line"), "text", "count", {
      strength: started * (1 - unit(s.step * 2)),
    }),
    ...(guess >= 0
      ? [
          label("guess", shifted(place, 0, 6.5), `your answer: ${guess}`, "muted", "note", {
            strength: started * (1 - s.room) * (1 - unit(s.step * 2)) * (1 - spotOf(s)),
          }),
        ]
      : []),
    label("count-tuples", [69, 26], of(counts.tuples, "tuple"), "text", "count", {
      strength: result,
    }),
    label(
      "count-attributes",
      [69, 32.5],
      counted(counts.attributes, "attribute"),
      "muted",
      "note",
      {
        strength: result,
      },
    ),
    label("count-cells", [-66, -4], of(counts.lines, "cell"), "text", "count", {
      strength: s.cells,
    }),
    label("count-pairs", [-66, 2.5], `in a grid of ${counts.pairs} pairs`, "muted", "note", {
      strength: s.cells,
    }),
  ].filter((item) => item.strength > 0);
}

/** "no line" beside each dot that has none. */
function missingLabels(s: Setup): Label[] {
  const strength = spotOf(s) * (1 - unit(s.step * 2));
  if (strength === 0) {
    return [];
  }
  return s.db.pilots.flatMap((_, i) =>
    hasLine(s, i)
      ? []
      : [
          label(
            `missing-${s.pilotSlots[i]}`,
            shifted(pilotDot(s, i), 2.6, 0),
            "no line",
            "text",
            "note",
            {
              anchor: "start",
              strength: strength * pilotStrength(s, i),
            },
          ),
        ],
  );
}

// ---- Areas for a click ----------------------------------------------------

function around(x0: number, y0: number, x1: number, y1: number): readonly Place[] {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

function areasOf(s: Setup): Area[] {
  const { pickP, pickF } = s;
  const row = mix(rowsOf(s).step, GRID.step, s.turn) * 0.46;
  const pilots = s.db.pilots.map((pilot, i): Area => {
    const [x, y] = pilotDot(s, i);
    const pressed = pickP === i && pickF < 0;
    return {
      key: `pilot-${s.pilotSlots[i]}`,
      corners:
        s.step < 0.5
          ? around(x - 58, y - row, x + 1.5, y + row)
          : around(x - row, y - 1.5, x + row, y + BELOW_GRID.name + 2.6),
      label: `Pilot: ${pilot.name}`,
      pressed,
      set: { pickP: pressed ? -1 : (s.pilotSlots[i] ?? -1), pickF: -1 },
    };
  });
  const flights = s.db.flights.map((flight, j): Area => {
    const [x, y] = fliesDot(s, j);
    const pressed = pickF === j && pickP < 0;
    return {
      key: `flies-${s.flightSlots[j]}`,
      corners: around(x - 1.5, y - row, x + 42, y + row),
      label: `Flight: ${flight.code} on ${flight.day}`,
      pressed,
      set: { pickP: -1, pickF: pressed ? -1 : (s.flightSlots[j] ?? -1) },
    };
  });
  const pairs = s.passing.flatMap((pair): Area[] => {
    const pilot = s.db.pilots[pair.i];
    const flight = s.db.flights[pair.j];
    if (pilot === undefined || flight === undefined || tested(s, pair.j) < 1) {
      return [];
    }
    const pressed = pickP === pair.i && pickF === pair.j;
    const { kind, corners } = pairShape(s, pair);
    return [
      {
        key: `pair-${s.pilotSlots[pair.i]}-${s.flightSlots[pair.j]}`,
        corners,
        label: `${kind}: ${pilot.name} and ${flight.code} on ${flight.day}`,
        pressed,
        set: {
          pickP: pressed ? -1 : (s.pilotSlots[pair.i] ?? -1),
          pickF: pressed ? -1 : (s.flightSlots[pair.j] ?? -1),
        },
      },
    ];
  });
  return [...pilots, ...flights, ...pairs];
}

/** What a pair is at this moment, and the outline of it. */
function pairShape(s: Setup, pair: Pair): { kind: string; corners: readonly Place[] } {
  if (s.bend >= 0.5) {
    const [x, y] = cellCenter(s, pair);
    const half = (GRID.step * CELL) / 2;
    return { kind: "Cell", corners: around(x - half, y - half, x + half, y + half) };
  }
  const k = folded(s, pair);
  const ends = endsOf(s, pair, k);
  if (k >= 0.5) {
    const [[x0, y], [x1]] = ends;
    const half = RESULT.step * 0.46;
    return { kind: "Result row", corners: around(x0 - 58, y - half, x1 + 42, y + half) };
  }
  return { kind: "Line", corners: strip(pathOf(s, ends), 1.3) };
}

// ---- The model ------------------------------------------------------------

function countsOf(s: Setup): Counts {
  const result = join(pilotRelation(s.db.pilots), fliesRelation(s.db.flights), NAMES, s.condition);
  return {
    pilots: s.db.pilots.length,
    flights: s.db.flights.length,
    pairs: s.pairs.length,
    lines: s.passing.length,
    failing: s.pairs.length - s.passing.length,
    tuples: result.tuples.length,
    attributes: result.attributes.length,
  };
}

export function model(params: Params): Model {
  const s = setupOf(params);
  const counts = countsOf(s);
  const linesAt = (i: number): number => s.passing.filter((pair) => pair.i === i).length;
  const namesWith = (test: (lines: number) => boolean): string[] =>
    s.db.pilots.filter((_, i) => test(linesAt(i))).map((pilot) => pilot.name);
  const picked: Picked = {
    pilot: s.db.pilots[s.pickP] ?? null,
    flight: s.db.flights[s.pickF] ?? null,
    lines: s.passing.filter((pair) => belongs(s, pair)).length,
  };
  return {
    camera: CAMERA,
    boxes: boxesOf(s),
    lines: linesOf(s),
    dots: dotsOf(s),
    labels: [
      ...headLabels(s),
      ...operatorLabels(s),
      ...rowLabels(s),
      ...resultLabels(s),
      ...countLabels(s, counts, picked),
      ...missingLabels(s),
    ],
    areas: areasOf(s),
    condition: s.condition === BASE_OSLO ? "oslo" : "id",
    counts,
    missing: namesWith((lines) => lines === 0),
    repeated: namesWith((lines) => lines > 1),
    picked,
  };
}
