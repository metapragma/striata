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
  type FLIES_ATTRIBUTES,
  FLIGHT_SLOTS,
  type Flight,
  fliesRelation,
  ID_MATCH,
  NAMES,
  OSLO,
  PILOT_SLOTS,
  type Pilot,
  pilotRelation,
} from "../../math/examples/flights";
import { clamp, mix, places, smooth, staggered, unit } from "../../math/motion";
import { type Condition, holds, join, product } from "../../math/relation";
import type { Vec3 } from "../../math/vec3";
import { between, type Place, path, shifted, strip } from "./math/path";

export type { Place } from "./math/path";

export type Params = {
  /** From 0 to 1: the picture is about the attribute id of both tables. */
  readonly ids: number;
  /** From 0 to 1: the operator ⋈ and its condition are there, and each row has a dot for its lines. */
  readonly operator: number;
  /** From 0 to 1: how far the test has run over the rows of flies. Each row draws its line. */
  readonly draw: number;
  /** From 0 to 1: the mark on the rows of pilot without a line. */
  readonly spot: number;
  /** From 0 to 1: how far these rows have tried all rows of flies again. */
  readonly search: number;
  /** From 0 to 1: the tables move up and make room for the result. */
  readonly room: number;
  /** From 0 to 1: how far the lines have become rows of the result. */
  readonly fold: number;
  /** From 0 to 1: the mark on the rows of pilot with more than one line. */
  readonly repeat: number;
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
  /** The row of flies that is pointed at: its slot in FLIGHT_SLOTS, or -1 for none. With both, the line between them is pointed at. */
  readonly pickF: number;
  /** The answer of the person, or -1 for none. */
  readonly guess: number;
};

/** What a color means. The view gives each tone its token. */
export type Tone = "pilot" | "flies" | "test" | "result" | "muted" | "text";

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

/** The ground of a half row that moves over other rows. */
export interface Plate {
  readonly key: string;
  readonly corners: readonly Place[];
}

export interface Label {
  readonly key: string;
  readonly at: Place;
  readonly anchor: "start" | "middle" | "end";
  readonly text: string;
  readonly tone: Tone;
  readonly style: "value" | "name" | "title" | "count" | "note" | "big";
  /** Above 0, up to 1. */
  readonly strength: number;
  /** True: this text is pointed at. */
  readonly strong: boolean;
}

/** An area of the picture that the person can click, and the values that a click sets. */
export interface Area {
  readonly key: string;
  readonly corners: readonly Place[];
  /** More outlines of the same area: the line from which a row of the result comes. */
  readonly raised: readonly (readonly Place[])[];
  /** True: the area is a thin strip along a line. */
  readonly thin: boolean;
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
  readonly rows: number;
  readonly attributes: number;
}

export interface Model {
  readonly camera: OrbitPose;
  readonly boxes: readonly Box[];
  readonly lines: readonly Line[];
  readonly dots: readonly Dot[];
  readonly labels: readonly Label[];
  /** The rows that are on their way to the result. They lie on everything else. */
  readonly moving: {
    readonly plates: readonly Plate[];
    readonly lines: readonly Line[];
    readonly labels: readonly Label[];
  };
  readonly areas: readonly Area[];
  readonly condition: "id" | "oslo";
  readonly counts: Counts;
  /** The names of the pilots without a line, in the order of the ids. */
  readonly missing: readonly string[];
  /** The names of the pilots with more than one line, in the order of the ids. */
  readonly repeated: readonly string[];
}

/** The largest value of `order`. Each whole number up to it is one fixed order of the rows. */
export const ORDER_MAX = 3;

// ---- Layout ---------------------------------------------------------------

const CAMERA: OrbitPose = { target: [0, 0, 0], yaw: 0, pitch: Math.PI / 2, height: 100 };

/**
 * Where each value of a row is, from the dot of the row. The attribute that
 * the condition reads is beside the dot. For pilot.id = flies.id, a line goes
 * from one id to the other id: from the two values that the condition compares.
 */
const PILOT_COLUMNS = [
  { name: "name", x: -51 },
  { name: "base", x: -36 },
  { name: "hours", x: -20.5 },
  { name: "id", x: -5.5 },
] as const;
/** For base = "Oslo", base and id change their places. The order of the attributes has no meaning in a relation. */
const PILOT_COLUMNS_OSLO = [
  { name: "name", x: -51 },
  { name: "id", x: -36 },
  { name: "hours", x: -20.5 },
  { name: "base", x: -7 },
] as const;
const FLIES_COLUMNS = [
  { name: "id", x: 5.5 },
  { name: "code", x: 21 },
  { name: "day", x: 36 },
] as const satisfies readonly { name: (typeof FLIES_ATTRIBUTES)[number]; x: number }[];
type PilotColumn = (typeof PILOT_COLUMNS | typeof PILOT_COLUMNS_OSLO)[number];
type FliesColumn = (typeof FLIES_COLUMNS)[number];

/** How far a half row reaches from its dot, away from the line and to the line. */
const PILOT_REACH = 57;
const FLIES_REACH = 42;
const DOT_REACH = 1.5;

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

/** The result: the two halves of a row, with a short line between the two ids. */
const RESULT = { pilotDot: 5, fliesDot: 9.5, names: 7, top: 12.8, step: 5.4 } as const;
/** The counts beside the result, or beside the grid. */
const LEFT_SIDE: Place = [-69, 26];
const RIGHT_SIDE: Place = [69, 26];
const NOTE_BELOW = 6.5;

/** The grid: the last column and the first row stay at their places when a row is added. */
const GRID = { right: 23, top: -32, column: 11.5, row: 10, title: -44.5, names: -38.7 } as const;
/** From the last row of the grid down to the dots of the pilots, and from there to their two values. */
const BELOW_GRID = { dot: 8, first: 4, second: 8.6 } as const;

/** The part of a place in the grid that the cell fills. */
const CELL = 0.82;
const CELL_WIDTH = GRID.column * CELL;
const CELL_HEIGHT = GRID.row * CELL;
const EDGE = 0.35;

// ---- Strength of the parts ------------------------------------------------

/** What the picture is not about now. */
const QUIET_TEXT = 0.35;
const QUIET_LINE = 0.22;
/** The line of a pair that fails. */
const FAIL_WIDTH = 0.36;
const PASS_WIDTH = 0.75;
/** The place of a line that became a row of the result. */
const TRACE = 0.6;
/** The lines in the grid: they show how to read a cell, but the cells are the picture. */
const IN_GRID = 0.55;
/** An empty cell: a place for a pair that fails. */
const EMPTY_CELL = 0.5;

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
  /** For each pilot, the number of the lines. */
  readonly linesOfPilot: readonly number[];
  /** Indices in the tables of the data, or -1. */
  readonly pickP: number;
  readonly pickF: number;
  /**
   * The parts of the change to a grid. First each row of pilot steps to its
   * column, so the rows are like stairs. Then the columns drop to one height
   * and the rows of flies get the distance of the grid. Then the lines bend.
   * Then the cells come.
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
    linesOfPilot: db.pilots.map((_, i) => sorted.filter((pair) => pair.i === i).length),
    ...picksOf(params, pilotSlots, flightSlots, sorted),
    step: smooth(grid / 0.25),
    turn: smooth((grid - 0.2) / 0.25),
    bend: smooth((grid - 0.45) / 0.35),
    cells: smooth((grid - 0.75) / 0.25),
    room: unit(params.room),
  };
}

/**
 * The rows that are pointed at. Two rows together name the line between them.
 * If this line is not there now, or if a row is not in the data now, the person
 * points at nothing.
 */
function picksOf(
  params: Params,
  pilotSlots: readonly number[],
  flightSlots: readonly number[],
  passing: readonly { readonly i: number; readonly j: number }[],
): { readonly pickP: number; readonly pickF: number } {
  const slotP = whole(params.pickP, -1, PILOT_SLOTS.length - 1);
  const slotF = whole(params.pickF, -1, FLIGHT_SLOTS.length - 1);
  const pickP = pilotSlots.indexOf(slotP);
  const pickF = flightSlots.indexOf(slotF);
  const both = slotP >= 0 && slotF >= 0;
  return both && !passing.some(({ i, j }) => i === pickP && j === pickF)
    ? { pickP: -1, pickF: -1 }
    : { pickP, pickF };
}

// ---- What the picture is about --------------------------------------------

function pointsAtSomething(s: Setup): boolean {
  return s.pickP >= 0 || s.pickF >= 0;
}

/** True if the pair belongs to each row that is pointed at. Without such a row, true for each pair. */
function belongs(s: Setup, pair: Pair): boolean {
  return (s.pickP < 0 || s.pickP === pair.i) && (s.pickF < 0 || s.pickF === pair.j);
}

function isMissing(s: Setup, i: number): boolean {
  return s.linesOfPilot[i] === 0;
}

function isRepeated(s: Setup, i: number): boolean {
  return (s.linesOfPilot[i] ?? 0) > 1;
}

/** From 0 to 1: how much the picture is about the pilots without a line. 0 if there are none. */
function spotOf(s: Setup): number {
  return s.linesOfPilot.includes(0) ? unit(s.params.spot) : 0;
}

/** From 0 to 1: how much the picture is about the pilots with more than one line. 0 if there are none. */
function repeatOf(s: Setup): number {
  return s.linesOfPilot.some((lines) => lines > 1) ? unit(s.params.repeat) : 0;
}

/** For a part of the picture: does it belong to what the picture can be about? */
interface Part {
  readonly picked: boolean;
  readonly missing: boolean;
  readonly repeated: boolean;
}

/** The strength of a part: 1 if the picture is about it, and less if the picture is about other parts. */
function strengthOf(s: Setup, part: Part, quiet: number): number {
  if (pointsAtSomething(s)) {
    return part.picked ? 1 : quiet;
  }
  const away = Math.max(part.missing ? 0 : spotOf(s), part.repeated ? 0 : repeatOf(s));
  return mix(1, quiet, away);
}

/** A row of pilot is picked with its lines, and with a line that ends at it. */
function pilotStrength(s: Setup, i: number): number {
  const picked = s.pickP === i || s.passing.some((pair) => pair.i === i && belongs(s, pair));
  return strengthOf(
    s,
    { picked, missing: isMissing(s, i), repeated: isRepeated(s, i) },
    QUIET_TEXT,
  );
}

function flightStrength(s: Setup, j: number): number {
  const own = s.passing.filter((pair) => pair.j === j);
  return strengthOf(
    s,
    {
      picked: s.pickF === j || own.some((pair) => belongs(s, pair)),
      missing: false,
      repeated: own.some((pair) => isRepeated(s, pair.i)),
    },
    QUIET_TEXT,
  );
}

/** The strength of a line, a cell, or a row of the result. */
function pairStrength(s: Setup, pair: Pair, quiet: number): number {
  return strengthOf(
    s,
    {
      picked: belongs(s, pair),
      missing: isMissing(s, pair.i),
      repeated: isRepeated(s, pair.i),
    },
    quiet,
  );
}

/** The strength of the values of an attribute. */
function attributeStrength(s: Setup, name: string): number {
  return name === "id" ? 1 : mix(1, QUIET_TEXT, unit(s.params.ids));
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
  return GRID.right - (s.db.pilots.length - 1 - place) * GRID.column;
}

function gridRow(place: number): number {
  return GRID.top + place * GRID.row;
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

/** The center of the cell of a pair. */
function cellCenter(s: Setup, pair: Pair): Place {
  return [gridColumn(s, s.pilotPlace[pair.i] ?? pair.i), gridRow(s.flightPlace[pair.j] ?? pair.j)];
}

function pilotColumns(s: Setup): readonly PilotColumn[] {
  return s.condition === BASE_OSLO ? PILOT_COLUMNS_OSLO : PILOT_COLUMNS;
}

/** The two attributes of pilot that have room below the grid: the name, and the one that the condition reads. */
function belowGrid(s: Setup): readonly [first: string, second: string] {
  return s.condition === BASE_OSLO ? ["name", "base"] : ["id", "name"];
}

/** From 0 to 1: how far the line of a pair has become a row of the result. The lines go one after the other. */
function folded(s: Setup, pair: Pair): number {
  if (!pair.passes) {
    return 0;
  }
  return smooth(staggered(s.params.fold, pair.rank, s.passing.length, 1.2));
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

/** The lines from one row to all rows of the other table: they come, and then the ones that fail go away. */
function tryStrength(progress: number): number {
  return smooth(progress / 0.2) * (1 - smooth((progress - 0.6) / 0.25));
}

function drawnStrength(progress: number): number {
  return smooth((progress - 0.6) / 0.25);
}

/** The row of flies that is tested now, or -1. */
function rowInTest(s: Setup): number {
  const draw = unit(s.params.draw);
  if (draw === 0 || draw === 1) {
    return -1;
  }
  return s.flightPlace.indexOf(Math.floor(draw * s.db.flights.length));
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

/** The lines at the two tables or in the grid, and the lines that are a part of the result. */
function linesOf(s: Setup): { readonly still: readonly Line[]; readonly moving: readonly Line[] } {
  const failing = s.pairs
    .filter((pair) => !pair.passes)
    .map((pair): Line => {
      const again = isMissing(s, pair.i) ? spotOf(s) * tryStrength(unit(s.params.search)) : 0;
      const seen = Math.max(unit(s.params.every), tryStrength(tested(s, pair.j)), again);
      return {
        key: `fail-${pair.i}-${pair.j}`,
        points: pathOf(s, endsOf(s, pair, 0)),
        width: FAIL_WIDTH,
        tone: "muted",
        strength: seen * pairStrength(s, pair, QUIET_LINE),
      };
    });
  const traces = s.passing.map(
    (pair): Line => ({
      key: `trace-${pair.i}-${pair.j}`,
      points: pathOf(s, endsOf(s, pair, 0)),
      width: FAIL_WIDTH,
      tone: "test",
      strength: folded(s, pair) > 0 ? TRACE * pairStrength(s, pair, QUIET_LINE) : 0,
    }),
  );
  const isMoving = (pair: Pair): boolean => folded(s, pair) > 0 && folded(s, pair) < 1;
  const passing = (pair: Pair): Line => {
    const progress = tested(s, pair.j);
    const drawn = drawnStrength(progress);
    return {
      key: `pass-${pair.i}-${pair.j}`,
      points: pathOf(s, endsOf(s, pair, folded(s, pair))),
      width: mix(FAIL_WIDTH, PASS_WIDTH, drawn),
      // A line gets its color when the test finds that the pair passes.
      tone: drawn > 0 ? "test" : "muted",
      strength:
        Math.max(drawn, tryStrength(progress)) *
        mix(1, IN_GRID, s.cells) *
        pairStrength(s, pair, QUIET_LINE),
    };
  };
  const there = (lines: readonly Line[]): readonly Line[] =>
    // The strong lines lie on the weak lines. Lines of one strength are together, so the page can draw them as one group.
    lines.filter((line) => line.strength > 0).sort((a, b) => a.strength - b.strength);
  return {
    still: [
      ...there(failing),
      ...there(traces),
      ...there(s.passing.filter((pair) => !isMoving(pair)).map(passing)),
    ],
    moving: there(s.passing.filter(isMoving).map(passing)),
  };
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
        hollow: all && isMissing(s, i),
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
function frame([x, y]: Place, tone: Tone, fade: number, level: number): Box[] {
  const along = (side: number): Box => ({
    center: [x, -y + (side * CELL_HEIGHT) / 2, level],
    size: [CELL_WIDTH + EDGE, EDGE, 0.01],
    tone,
    fade,
  });
  const up = (side: number): Box => ({
    center: [x + (side * CELL_WIDTH) / 2, -y, level],
    size: [EDGE, CELL_HEIGHT - EDGE, 0.01],
    tone,
    fade,
  });
  return [along(1), along(-1), up(1), up(-1)];
}

function boxesOf(s: Setup): Box[] {
  if (s.cells <= 0) {
    return [];
  }
  return s.pairs.flatMap((pair) => {
    const center = cellCenter(s, pair);
    const [x, y] = center;
    if (!pair.passes) {
      return frame(center, "muted", 1 - EMPTY_CELL * s.cells, 0);
    }
    const fade = 1 - s.cells * pairStrength(s, pair, QUIET_TEXT);
    const half = (tone: Tone, side: number): Box => ({
      center: [x + (side * CELL_WIDTH) / 4, -y, 0],
      size: [CELL_WIDTH / 2, CELL_HEIGHT, 0.01],
      tone,
      fade,
    });
    return [half("pilot", -1), half("flies", 1), ...frame(center, "result", fade, 0.02)];
  });
}

/** The two strengths of a text that goes away at one place and comes back at another. */
function handOver(k: number): { readonly before: number; readonly after: number } {
  return { before: 1 - unit(k * 3), after: unit(k * 3 - 2) };
}

/** The title and the names of the attributes of the two tables. */
function headLabels(s: Setup): Label[] {
  const rows = rowsOf(s);
  const title = mix(rows.title, GRID.title, s.turn);
  const names = mix(rows.names, GRID.names, s.turn);
  const foot = gridFoot(s);
  const beside = gridColumn(s, 0) - GRID.column;
  // The words of pilot go away above the table and come back beside the columns.
  const above = handOver(s.step).before;
  const below = handOver(s.turn).after;
  const [first, second] = belowGrid(s);
  return [
    label("title-pilot", [PILOT_DOT - 28, rows.title], "pilot", "pilot", "title", {
      strength: above,
    }),
    ...pilotColumns(s).map(({ name, x }) =>
      label(`name-pilot-${name}`, [PILOT_DOT + x, rows.names], name, "pilot", "name", {
        strength: above * attributeStrength(s, name),
      }),
    ),
    label(
      "foot-pilot",
      [beside - 11, foot + (BELOW_GRID.first + BELOW_GRID.second) / 2],
      "pilot",
      "pilot",
      "title",
      { strength: below },
    ),
    label("foot-first", [beside, foot + BELOW_GRID.first], first, "pilot", "name", {
      strength: below,
    }),
    label("foot-second", [beside, foot + BELOW_GRID.second], second, "pilot", "name", {
      strength: below,
    }),
    label("title-flies", [FLIES_DOT + 21, title], "flies", "flies", "title"),
    ...FLIES_COLUMNS.map(({ name, x }) =>
      label(`name-flies-${name}`, [FLIES_DOT + x, names], name, "flies", "name", {
        strength: attributeStrength(s, name),
      }),
    ),
  ];
}

/** The operator between the two tables, and its condition. While a row is tested, its id is in the condition. */
function operatorLabels(s: Setup): Label[] {
  const strength = unit(s.params.operator);
  if (strength === 0) {
    return [];
  }
  const rows = rowsOf(s);
  const height = mix(rows.names, GRID.title, s.turn);
  const { left, right } = conditionText(s);
  return [
    label("operator", [GAP_MIDDLE, rows.title], "⋈", "test", "big", {
      strength: strength * handOver(s.step).before,
    }),
    label("condition-left", [GAP_MIDDLE - 2.6, height], left.text, "pilot", "value", {
      anchor: "end",
      strength,
      strong: left.strong,
    }),
    label("condition-sign", [GAP_MIDDLE, height], "=", "test", "value", { strength }),
    label("condition-right", [GAP_MIDDLE + 2.6, height], right.text, right.tone, "value", {
      anchor: "start",
      strength,
      strong: right.strong,
    }),
  ];
}

interface Side {
  readonly text: string;
  readonly tone: Tone;
  readonly strong: boolean;
}

function conditionText(s: Setup): { readonly left: Side; readonly right: Side } {
  const plain = (text: string, tone: Tone): Side => ({ text, tone, strong: false });
  if (s.condition === BASE_OSLO) {
    return { left: plain("base", "pilot"), right: plain(`“${OSLO}”`, "test") };
  }
  const sides = { left: plain("pilot.id", "pilot"), right: plain("flies.id", "flies") };
  const flight = s.db.flights[rowInTest(s)];
  if (flight !== undefined) {
    return { ...sides, right: { text: String(flight.id), tone: "flies", strong: true } };
  }
  // One pilot without a line tries all rows of flies again.
  const missing = s.db.pilots.flatMap((_, i) => (isMissing(s, i) ? [i] : []));
  const only = s.db.pilots[missing.length === 1 ? (missing[0] ?? -1) : -1];
  // If the person points at another row, its lines are strong, and this id would be wrong for them.
  const isAbout = !pointsAtSomething(s) || s.pickP === missing[0];
  if (only !== undefined && isAbout && spotOf(s) >= 0.5) {
    return { ...sides, left: { text: String(only.id), tone: "pilot", strong: true } };
  }
  return sides;
}

const pilotValue = (pilot: Pilot, { name }: PilotColumn): string => String(pilot[name]);
const flightValue = (flight: Flight, { name }: FliesColumn): string => String(flight[name]);

function pilotLabels(s: Setup, pilot: Pilot, i: number): Label[] {
  const dot = pilotDot(s, i);
  const key = `pilot-${s.pilotSlots[i]}`;
  const strength = pilotStrength(s, i);
  const strong = s.pickP === i;
  const { before, after } = handOver(s.step);
  const [first, second] = belowGrid(s);
  const idStays = first === "id";
  return [
    ...pilotColumns(s).map((column) => {
      const { name, x } = column;
      // The id is beside the dot, so it can go below the dot without a gap in time.
      const stays = name === "id" && idStays;
      return label(
        `${key}-${name}`,
        stays
          ? shifted(dot, mix(x, 0, s.step), mix(0, BELOW_GRID.first, s.step))
          : shifted(dot, x, 0),
        pilotValue(pilot, column),
        "pilot",
        "value",
        { strength: (stays ? 1 : before) * strength * attributeStrength(s, name), strong },
      );
    }),
    ...pilotColumns(s)
      .filter(({ name }) => name === second || (name === first && !idStays))
      .map((column) =>
        label(
          `${key}-${column.name}-below`,
          shifted(dot, 0, column.name === first ? BELOW_GRID.first : BELOW_GRID.second),
          pilotValue(pilot, column),
          "pilot",
          "value",
          { strength: after * strength, strong },
        ),
      ),
  ];
}

function flightLabels(s: Setup, flight: Flight, j: number): Label[] {
  const dot = fliesDot(s, j);
  const strength = flightStrength(s, j);
  return FLIES_COLUMNS.map((column) => {
    // A pilot without a line looks for its id in this column, so all of the column stays strong.
    const read = column.name === "id" && !pointsAtSomething(s) ? spotOf(s) : 0;
    return label(
      `flies-${s.flightSlots[j]}-${column.name}`,
      shifted(dot, column.x, 0),
      flightValue(flight, column),
      "flies",
      "value",
      {
        strength: Math.max(strength, read) * attributeStrength(s, column.name),
        strong: s.pickF === j || rowInTest(s) === j,
      },
    );
  });
}

function around(x0: number, y0: number, x1: number, y1: number): readonly Place[] {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

/** The outlines of the two halves of a row of the result, on its way or at its place. */
function halvesOf(
  [x0, y0]: Place,
  [x1, y1]: Place,
): { readonly pilot: readonly Place[]; readonly flies: readonly Place[] } {
  const half = RESULT.step * 0.46;
  return {
    pilot: around(x0 - PILOT_REACH, y0 - half, x0 + DOT_REACH, y0 + half),
    flies: around(x1 - DOT_REACH, y1 - half, x1 + FLIES_REACH, y1 + half),
  };
}

/** The rows of the result. Each is a copy of the two rows at the ends of its line. */
function resultOf(s: Setup): {
  readonly heads: readonly Label[];
  readonly landed: readonly Label[];
  readonly moving: readonly Label[];
  readonly plates: readonly Plate[];
} {
  const started = unit(unit(s.params.fold) * 12);
  const head = (side: "pilot" | "flies", dot: number, { name, x }: PilotColumn | FliesColumn) =>
    label(
      `result-${side}-${name}`,
      [dot + x, RESULT.names],
      name === "id" ? `${side}.id` : name,
      side,
      "name",
      { strength: started },
    );
  const landed: Label[] = [];
  const moving: Label[] = [];
  const plates: Plate[] = [];
  for (const pair of s.passing) {
    const k = folded(s, pair);
    const pilot = s.db.pilots[pair.i];
    const flight = s.db.flights[pair.j];
    if (k === 0 || pilot === undefined || flight === undefined) {
      continue;
    }
    const [left, right] = endsOf(s, pair, k);
    const key = `result-${s.pilotSlots[pair.i]}-${s.flightSlots[pair.j]}`;
    const more = {
      strength: pairStrength(s, pair, QUIET_TEXT),
      strong: pointsAtSomething(s) && belongs(s, pair),
    };
    const texts = [
      ...pilotColumns(s).map((column) =>
        label(
          `${key}-pilot-${column.name}`,
          shifted(left, column.x, 0),
          pilotValue(pilot, column),
          "pilot",
          "value",
          more,
        ),
      ),
      ...FLIES_COLUMNS.map((column) =>
        label(
          `${key}-flies-${column.name}`,
          shifted(right, column.x, 0),
          flightValue(flight, column),
          "flies",
          "value",
          more,
        ),
      ),
    ];
    if (k === 1) {
      landed.push(...texts);
      continue;
    }
    moving.push(...texts);
    const halves = halvesOf(left, right);
    plates.push(
      { key: `${key}-pilot`, corners: halves.pilot },
      { key: `${key}-flies`, corners: halves.flies },
    );
  }
  return {
    heads: [
      ...pilotColumns(s).map((column) => head("pilot", RESULT.pilotDot, column)),
      ...FLIES_COLUMNS.map((column) => head("flies", RESULT.fliesDot, column)),
    ],
    landed,
    moving,
    plates,
  };
}

/** "1 line", "6 lines". */
function counted(n: number, one: string): string {
  return `${n} ${one}${n === 1 ? "" : "s"}`;
}

function countLabels(s: Setup, counts: Counts): Label[] {
  const { params } = s;
  // A line counts from the moment when it gets its color.
  const drawn = s.passing.filter((pair) => drawnStrength(tested(s, pair.j)) > 0);
  const own = s.passing.filter((pair) => belongs(s, pair)).length;
  /** The things that belong to the row that is pointed at, of all things. Without such a row, all things. */
  const of = (pairs: readonly Pair[], one: string): string => {
    const all = counted(pairs.length, one);
    return pointsAtSomething(s)
      ? `${pairs.filter((pair) => belongs(s, pair)).length} of ${all}`
      : all;
  };
  /** The pairs that pass, of all pairs of the row that is pointed at. Without such a row, of all pairs. */
  const ofPairs = (one: string): string =>
    `${own} of ${counted(s.pairs.filter((pair) => belongs(s, pair)).length, one)}`;
  const passes = `pass${own === 1 ? "es" : ""} the condition`;

  const every = unit(params.every) >= 0.5;
  // The count is a part of the picture of the two tables. It goes away with that picture.
  const started =
    smooth(unit(params.draw) * 8) *
    (1 - unit(s.room * 3)) *
    handOver(s.step).before *
    mix(1, QUIET_TEXT, pointsAtSomething(s) ? 0 : spotOf(s));
  const last = Math.max(s.db.pilots.length, s.db.flights.length) - 1;
  const below: Place = [GAP_MIDDLE, rowHeight(s, last) + 9.5];
  const guess = whole(params.guess, -1, 99);
  const edited = [params.extraPilot, params.extraFlight, params.removeFlight].some(
    (value) => value >= 0.5,
  );

  const folding = unit(unit(params.fold) * 12);
  const landed = s.passing.filter((pair) => folded(s, pair) === 1);
  return [
    label("count-lines", below, every ? ofPairs("line") : of(drawn, "line"), "text", "count", {
      strength: started,
    }),
    label("count-lines-pass", shifted(below, 0, NOTE_BELOW), passes, "muted", "note", {
      strength: every ? started : 0,
    }),
    // The answer was for the tables of the question. With other tables it would look wrong.
    label("guess", shifted(below, 0, NOTE_BELOW), `your answer: ${guess}`, "muted", "note", {
      strength: guess >= 0 && !edited && !every ? started : 0,
    }),
    label("count-from", LEFT_SIDE, of(s.passing, "line"), "text", "count", {
      strength: folding,
    }),
    label("count-rows", RIGHT_SIDE, of(landed, "row"), "text", "count", { strength: folding }),
    label(
      "count-attributes",
      shifted(RIGHT_SIDE, 0, NOTE_BELOW),
      counted(counts.attributes, "attribute"),
      "muted",
      "note",
      { strength: folding },
    ),
    label("count-cells", [LEFT_SIDE[0], -4], ofPairs("cell"), "text", "count", {
      strength: s.cells,
    }),
    label("count-cells-pass", [LEFT_SIDE[0], -4 + NOTE_BELOW], passes, "muted", "note", {
      strength: s.cells,
    }),
  ];
}

/** "no line" beside each dot that has none. */
function missingLabels(s: Setup): Label[] {
  const strength = spotOf(s) * handOver(s.step).before;
  return s.db.pilots.flatMap((_, i) =>
    isMissing(s, i)
      ? [
          label(
            `missing-${s.pilotSlots[i]}`,
            shifted(pilotDot(s, i), 2.6, 0),
            "no line",
            "text",
            "note",
            {
              anchor: "start",
              // While the row tries all rows of flies, its lines start here.
              strength: strength * (1 - tryStrength(unit(s.params.search))) * pilotStrength(s, i),
            },
          ),
        ]
      : [],
  );
}

// ---- Areas for a click ----------------------------------------------------

/** The things with the first place first, so that the Tab key goes from the top down. */
function inOrder<T>(things: readonly T[], place: readonly number[]): readonly T[] {
  return things
    .map((thing, i) => ({ thing, at: place[i] ?? i }))
    .sort((a, b) => a.at - b.at)
    .map(({ thing }) => thing);
}

function areasOf(s: Setup): Area[] {
  const { pickP, pickF } = s;
  const row = mix(rowsOf(s).step, GRID.row, s.turn) * 0.46;
  const pilots = s.db.pilots.map((pilot, i): Area => {
    const [x, y] = pilotDot(s, i);
    const pressed = pickP === i && pickF < 0;
    return {
      key: `pilot-${s.pilotSlots[i]}`,
      corners:
        s.step < 0.5
          ? around(x - PILOT_REACH, y - row, x + DOT_REACH, y + row)
          : around(
              x - CELL_WIDTH / 2,
              y - DOT_REACH,
              x + CELL_WIDTH / 2,
              y + BELOW_GRID.second + 2.6,
            ),
      raised: [],
      thin: false,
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
      corners: around(x - DOT_REACH, y - row, x + FLIES_REACH, y + row),
      raised: [],
      thin: false,
      label: `Flight: ${flight.code} on ${flight.day}`,
      pressed,
      set: { pickP: -1, pickF: pressed ? -1 : (s.flightSlots[j] ?? -1) },
    };
  });
  const pairs = [...s.passing]
    .sort((a, b) => a.rank - b.rank)
    .flatMap((pair): Area[] => {
      const pilot = s.db.pilots[pair.i];
      const flight = s.db.flights[pair.j];
      const shape = pairShape(s, pair);
      if (pilot === undefined || flight === undefined || shape === null) {
        return [];
      }
      const pressed = pickP === pair.i && pickF === pair.j;
      return [
        {
          key: `pair-${s.pilotSlots[pair.i]}-${s.flightSlots[pair.j]}`,
          corners: shape.corners,
          raised: shape.raised,
          thin: shape.thin,
          label: `${shape.kind}: ${pilot.name} and ${flight.code} on ${flight.day}`,
          pressed,
          set: {
            pickP: pressed ? -1 : (s.pilotSlots[pair.i] ?? -1),
            pickF: pressed ? -1 : (s.flightSlots[pair.j] ?? -1),
          },
        },
      ];
    });
  return [...inOrder(pilots, s.pilotPlace), ...inOrder(flights, s.flightPlace), ...pairs];
}

interface Shape {
  readonly kind: "Line" | "Result row" | "Cell";
  readonly corners: readonly Place[];
  readonly raised: readonly (readonly Place[])[];
  readonly thin: boolean;
}

/** What a pair is at this moment, and the outline of it. Null while it is not drawn. */
function pairShape(s: Setup, pair: Pair): Shape | null {
  if (tested(s, pair.j) < 1) {
    return null;
  }
  if (s.cells >= 0.5) {
    const [x, y] = cellCenter(s, pair);
    const [w, h] = [CELL_WIDTH / 2, CELL_HEIGHT / 2];
    return { kind: "Cell", corners: around(x - w, y - h, x + w, y + h), raised: [], thin: false };
  }
  const k = folded(s, pair);
  const line = strip(pathOf(s, endsOf(s, pair, 0)), 1.3);
  if (k === 0) {
    return { kind: "Line", corners: line, raised: [], thin: true };
  }
  // The two halves and the short way between them: from the left to the right above, and back below.
  const { pilot, flies } = halvesOf(...endsOf(s, pair, k));
  const corners = [...pilot.slice(0, 2), ...flies, ...pilot.slice(2)];
  return { kind: "Result row", corners, raised: [line], thin: false };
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
    rows: result.tuples.length,
    attributes: result.attributes.length,
  };
}

export function model(params: Params): Model {
  const s = setupOf(params);
  const counts = countsOf(s);
  const lines = linesOf(s);
  const result = resultOf(s);
  const namesOf = (test: (s: Setup, i: number) => boolean): string[] =>
    s.db.pilots.filter((_, i) => test(s, i)).map((pilot) => pilot.name);
  return {
    camera: CAMERA,
    boxes: boxesOf(s),
    lines: lines.still,
    dots: dotsOf(s),
    // Text that cannot be seen is not there. A screen reader would read it.
    labels: [
      ...headLabels(s),
      ...operatorLabels(s),
      ...s.db.pilots.flatMap((pilot, i) => pilotLabels(s, pilot, i)),
      ...s.db.flights.flatMap((flight, j) => flightLabels(s, flight, j)),
      ...result.heads,
      ...result.landed,
      ...countLabels(s, counts),
      ...missingLabels(s),
    ].filter((item) => item.strength > 0),
    moving: { plates: result.plates, lines: lines.moving, labels: result.moving },
    areas: areasOf(s),
    condition: s.condition === BASE_OSLO ? "oslo" : "id",
    counts,
    missing: namesOf(isMissing),
    repeated: namesOf(isRepeated),
  };
}
