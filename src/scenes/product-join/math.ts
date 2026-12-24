/**
 * Scene: the Cartesian product and the join.
 *
 * Pure mathematics. No graphics imports and no DOM. The views draw only what
 * `model` returns: boxes in the 3D scene, and text and click areas at places
 * of the picture.
 *
 * The grid lies on the ground. A pilot is a column: pilot i is the strip from
 * x = i to x = i + 1. A row of flies is a row: row j is the strip from y = j
 * to y = j + 1. The height z shows the two id values of a cell as two posts.
 */
import { cameraBasis, nearness, type OrbitPose, project } from "../../math/camera";
import { hull } from "../../math/hull";
import type { Vec3 } from "../../math/vec3";
import {
  type Algebra,
  algebra,
  conditionOf,
  type Database,
  database,
  FLIES_ATTRIBUTES,
  FLIGHT_SLOTS,
  type Flight,
  FRI,
  LARGE,
  largeIds,
  matchingPairs,
  OSLO,
  PILOT_ATTRIBUTES,
  PILOT_SLOTS,
  type Pilot,
  type Projection,
  type Recipe,
} from "./math/data";
import {
  clamp,
  hasMark,
  MARK_LIMIT,
  mix,
  places,
  smooth,
  staggered,
  toggleMark,
  unit,
} from "./math/order";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type Params = {
  /** 0: the tuples are in their two tables. 1: they are on the two axes of the grid. */
  readonly axes: number;
  /** From 0 to 1: how much the attributes base and day show at the axes. The id and the name always show. */
  readonly more: number;
  /** From 0 to 1: the part of the cells of the product that exist. */
  readonly fill: number;
  /** Degrees. The turn of the camera about the vertical axis. */
  readonly yaw: number;
  /** Degrees. 90: the camera looks straight down. */
  readonly pitch: number;
  /** From 0 to 1: how far the posts are up. */
  readonly posts: number;
  /** From 0 to 1: how far the test of the condition has run over the grid. */
  readonly sift: number;
  /** From 0 to 1: the mark on the pilots that are not in the result. */
  readonly spot: number;
  /** From 0 to 1: how far the kept cells have sent their values to the result table. */
  readonly result: number;
  /** From 0 to 1: how far the result table is hidden. */
  readonly dim: number;
  /** The pilot that is pointed at: its slot in PILOT_SLOTS, or -1 for none. */
  readonly pickP: number;
  /** The row of flies that is pointed at: its slot in FLIGHT_SLOTS, or -1 for none. */
  readonly pickF: number;
  /** From 0 to 1: how much the picture is about the cell that is pointed at. At 0, all posts and texts are as without it. */
  readonly focus: number;
  /** 1: the condition has the part pilot.id = flies.id. */
  readonly idMatch: number;
  /** 1: the condition has the part base = "Oslo". */
  readonly baseOslo: number;
  /** From 0 to 1: how far the cells that only the part base = "Oslo" removes are gone. */
  readonly narrow: number;
  /** 1: the condition has the part day = "Fri". */
  readonly dayFri: number;
  /** 0: the parts are joined with ∧. 1: with ∨. */
  readonly any: number;
  /** 1: ¬ in front of the condition. */
  readonly negate: number;
  /** 0: the formula is a selection of a product. 1: it is a join. */
  readonly form: number;
  /** Which question is open: 0 none, 1 the question of step 4, 2 the question of step 7. */
  readonly quiz: number;
  /** Which answer the picture shows while no question is open: 0 none, 1 or 2 as for quiz. */
  readonly review: number;
  /** 1: the pilot Fay is in the table pilot. */
  readonly extraPilot: number;
  /** 1: the table flies has a row for Chen. */
  readonly extraFlight: number;
  /** 1: the row of flies of Bo is removed. */
  readonly removeFlight: number;
  /** The order of the rows. 0: sorted by id. Each next whole number is another fixed order. */
  readonly order: number;
  /** 1: the large example, 1000 pilots and 1200 flights. */
  readonly large: number;
  /** The answers of the person: a number (-1: none) and a set of marked cells. */
  readonly guess4: number;
  readonly marks4: number;
  readonly guess7: number;
  readonly marks7: number;
  /** Which attributes the result table keeps: 0 all, 1 without flies.id, 2 the attributes of pilot. */
  readonly projection: number;
};

/** What a color means. The view gives each tone its token. */
export type Tone = "pilot" | "flies" | "test" | "result" | "line" | "muted" | "text";

/** A place in the picture: from the middle, x to the right and y down, in hundredths of the picture height. */
export type Place = readonly [x: number, y: number];

export interface Box {
  readonly center: Vec3;
  readonly size: Vec3;
  readonly tone: Tone;
  /** From 0 to 1. 0: the full color. 1: the color of `toward`, or of the background. */
  readonly fade: number;
  readonly toward?: Tone;
  /** From 0 to 1. 0: solid. Above 0: like glass, so that the objects behind it show through. 1: not visible. */
  readonly clear: number;
}

export type LabelStyle = "value" | "name" | "title" | "count" | "note" | "big" | "mark";

export interface Label {
  readonly key: string;
  readonly at: Place;
  readonly anchor: "start" | "middle" | "end";
  readonly text: string;
  readonly tone: Tone;
  readonly style: LabelStyle;
  /** From 0 (not visible) to 1. */
  readonly strength: number;
  /** True: this text is pointed at. */
  readonly strong: boolean;
}

/** An area of the picture that the person can click, and the values that a click sets. */
export interface Area {
  readonly key: string;
  /** The outline of the area on the ground. */
  readonly corners: readonly Place[];
  /** The outlines of the parts that stand on the area: the posts of a cell. A click on one of them is a click on the area. */
  readonly raised: readonly (readonly Place[])[];
  readonly label: string;
  readonly pressed: boolean;
  readonly tabStop: boolean;
  readonly set: Partial<Params>;
}

export interface Counts {
  readonly pilots: number;
  readonly flights: number;
  /** The size of the product: pilots · flights. */
  readonly cells: number;
  /** The cells that exist now, while the product fills. */
  readonly shown: number;
  /** The cells that pass the condition. All cells if there is no condition. */
  readonly kept: number;
  /** The cells that the running test has not removed yet. */
  readonly remaining: number;
  /** The columns and the rows of which every cell passes. */
  readonly fullColumns: number;
  readonly fullRows: number;
  /** The columns and the rows with at least one cell that passes. */
  readonly keptColumns: number;
  readonly keptRows: number;
  /** The size of the result table. */
  readonly resultTuples: number;
  readonly resultAttributes: number;
  /** The cells with pilot.id = flies.id: the size of the join on the id. */
  readonly idMatches: number;
}

export interface Model {
  readonly camera: OrbitPose;
  /** The angles of the camera in degrees, for the drag that turns it. */
  readonly turn: { readonly yaw: number; readonly pitch: number };
  readonly boxes: readonly Box[];
  readonly labels: readonly Label[];
  readonly areas: readonly Area[];
  readonly counts: Counts;
  /** The condition θ in parts. `parts` is 0 if there is no selection. */
  readonly recipe: Recipe & { readonly parts: number };
  /** 0: the formula is a selection of a product. 1: it is a join. */
  readonly form: 0 | 1;
  readonly projection: Projection;
  /** True if pilot.id = flies.id in each tuple of the result. Then the result without flies.id says the same. */
  readonly idsAgree: boolean;
  readonly large: boolean;
  /** The pilot and the row of flies that are pointed at. */
  readonly picked: {
    readonly pilot: Pilot | null;
    readonly flight: Flight | null;
  };
  /** The names of the pilots without a row in flies. They are not in the result of the join on the id. */
  readonly missing: readonly string[];
  /** The answer of the person to the open question, or null. */
  readonly guess: number | null;
}

export const YAW_RANGE = [-35, 35] as const;
export const PITCH_RANGE = [20, 90] as const;
/**
 * From this tilt on, the turn of the person starts to turn the camera. Before
 * it, the view is from above or near it: a turn there would only move the
 * flat picture and its text out of the frame.
 */
const TURN_FROM = 0.6;
/** A full drag over the height of the picture turns the camera by this many degrees. */
export const DEGREES_FOR_FULL_DRAG = 180;

const DEGREE = Math.PI / 180;

/**
 * The two views that the steps use. The camera moves between them when the
 * pitch changes. `height` is the count of world units from the bottom to the
 * top of the picture. `center` is the place of the middle of the grid in the
 * picture.
 */
export const TOP_VIEW = { yaw: 0, pitch: 90, height: 9.4, center: [-32.8, 0.4] } as const;
export const TILTED_VIEW = { yaw: -22, pitch: 42, height: 8.2, center: [-19, 4] } as const;

/** The camera turns about the middle of the grid of the example. */
const GRID_MIDDLE: Vec3 = [2.5, 3, 0];

/** World units of height for one unit of id. The largest id, 60, gives a post of 2.4. */
export const HEIGHT_PER_ID = 0.04;

/** The width of a post. */
const POST_WIDTH = 0.24;

/** Where the two posts of a cell stand in the cell, from its corner. */
const PILOT_POST: readonly [number, number] = [0.34, 0.5];
const FLIES_POST: readonly [number, number] = [0.66, 0.5];

const GAP = 0.05;
const LINE = 0.024;

// Places of text, in hundredths of the picture height.
/** From the front edge of the grid down to the first line of the text of a pilot, and from line to line. */
const STACK_TOP = 4.2;
const STACK_STEP = 5.4;
/** From the left edge of the grid to the end of the text of a row of flies, and from column to column. */
const FLIES_END = -2.6;
const FLIES_STEP = 10.6;
/** The attribute names of flies and the title of flies stand this far above the back corner of the grid. */
const NAMES_ABOVE = 4.6;
const TITLE_ABOVE = 10.8;
/** The width of the id of a row of flies. */
const ID_WIDTH = 4.2;
/** From the front corner of the grid to the left end of the title of pilot, and of "1,200 flights". */
const PILOT_TITLE_LEFT = 24.5;
const LARGE_TEXT_WIDTH = 28;
const PILOT_TABLE = { columns: [-58, -44, -29, -13], title: -30.6, top: -10, step: 6.4 } as const;
const FLIES_TABLE = { columns: [26, 42, 57], title: 44, top: -10, step: 6.4 } as const;
const RESULT_COLUMNS: Readonly<Record<string, number>> = {
  "pilot.id": 8,
  name: 20.5,
  base: 32.5,
  hours: 44.5,
  "flies.id": 57.5,
  code: 69.5,
  day: 80.5,
};
/**
 * The middle of the text at the right side: the count and the cell that is
 * pointed at. It is the middle of the formula: see `.picture-formula` in `base.css`.
 */
const SIDE_MIDDLE = 41.9;
/** The middle of the comparison in the tilted view, where the grid reaches further to the right. */
const COMPARED = [62, -2] as const;
const PILOT_SIDE = new Set(["pilot.id", "name", "base", "hours"]);

function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function whole(value: number, min: number, max: number): number {
  return clamp(Math.round(finite(value, min)), min, max);
}

/** A switch is on from 0.5. A value that is not a number is off. */
function isOn(value: number): boolean {
  return value >= 0.5;
}

/** A whole number with a comma between each three digits: 1200000 gives "1,200,000". */
export function grouped(value: number): string {
  const digits = String(Math.abs(Math.trunc(value)));
  let text = "";
  for (let i = 0; i < digits.length; i += 1) {
    if (i > 0 && (digits.length - i) % 3 === 0) {
      text += ",";
    }
    text += digits[i] ?? "";
  }
  return value < 0 ? `-${text}` : text;
}

/** From 0 to 1: how much of the turn shows at a tilt. 0 in the view from above, 1 in the tilted view of the steps. */
export function turnShare(tilt: number): number {
  return smooth(unit((tilt - TURN_FROM) / (1 - TURN_FROM)));
}

/**
 * The pose of the camera for the two angles in degrees. Between the two
 * views, the frame moves with the pitch, and the turn comes in with the tilt.
 */
export function cameraPose(yaw: number, pitch: number, wide = 1): OrbitPose {
  const tilt = tiltOf(pitch);
  const turn = clamp(finite(yaw, 0), YAW_RANGE[0], YAW_RANGE[1]) * turnShare(tilt);
  const angles = {
    yaw: turn * DEGREE,
    pitch: clamp(finite(pitch, 90), PITCH_RANGE[0], PITCH_RANGE[1]) * DEGREE,
  };
  // `wide` above 1 shows more around the middle of the grid, which keeps its place.
  const height = mix(TOP_VIEW.height, TILTED_VIEW.height, tilt) * wide;
  // The point in the middle of the picture, so that the middle of the grid is at its place.
  const { right, up } = cameraBasis(angles.yaw, angles.pitch);
  const dx = (-mix(TOP_VIEW.center[0], TILTED_VIEW.center[0], tilt) * height) / 100;
  const dy = (mix(TOP_VIEW.center[1], TILTED_VIEW.center[1], tilt) * height) / 100;
  return {
    ...angles,
    height,
    target: [
      GRID_MIDDLE[0] + dx * right[0] + dy * up[0],
      GRID_MIDDLE[1] + dx * right[1] + dy * up[1],
      GRID_MIDDLE[2] + dx * right[2] + dy * up[2],
    ],
  };
}

/**
 * The highest and the lowest place for the middle of a line of text, in
 * hundredths of the picture height from the middle of the picture.
 */
const TEXT_CEILING = -47.4;
const TEXT_FLOOR = 47.4;
/** The left edge of the picture, with a small margin. The picture is 16 to 9, so it is 177.8 wide. */
const LEFT_EDGE = -88.4;
/** The room above the top of the tallest post, for the number that can stand there. */
const POST_ROOM = 4;
/** No post has its middle nearer than this to the left or the right edge of its cell. */
const POST_INSET = 0.3;

/** What the grid needs around it in the picture. */
export interface Room {
  /** From the front edge of the grid down to the last line of the text of a pilot. */
  readonly below: number;
  /** From the back edge of the grid up to the title of flies. */
  readonly above: number;
  /** From the left corners of the grid to the left end of the text there. */
  readonly left: number;
  /** The height of the tallest post, in world units. */
  readonly posts: number;
}

/**
 * The pose of the camera for a grid of a size, so that the text around the
 * grid and the posts are in the picture. The views of the steps have room for
 * the example, so they are the poses of `cameraPose`. A large turn or a large
 * grid needs more: then the picture shows more, and the grid moves up, down
 * or to the right.
 */
export function fittedPose(
  yaw: number,
  pitch: number,
  columns: number,
  rows: number,
  room: Room,
): OrbitPose {
  const plain = cameraPose(yaw, pitch);
  const y = (point: Vec3): number => placeOf(plain, point)[1];
  const middle = y(GRID_MIDDLE);
  const front = Math.max(y([0, 0, 0]), y([columns - 0.5, 0, 0]));
  const back = Math.min(y([0, rows, 0]), y([columns, rows, 0]));
  // The posts of the last row. A post can stand left or right of the middle of its cell.
  const tops = Math.min(
    y([POST_INSET, rows - 0.5, room.posts]),
    y([columns - POST_INSET, rows - 0.5, room.posts]),
  );
  const span = TEXT_FLOOR - TEXT_CEILING;
  // A distance in the picture gets smaller by the factor `wide`. The room for text does not.
  const wide = Math.max(
    1,
    (front - back) / (span - room.below - room.above),
    (front - tops) / (span - room.below - POST_ROOM),
  );
  const pose = wide === 1 ? plain : cameraPose(yaw, pitch, wide);
  const seen = (value: number): number => middle + (value - middle) / wide;
  const low = seen(front) + room.below;
  const high = Math.min(seen(back) - room.above, seen(tops) - POST_ROOM);
  const up = low > TEXT_FLOOR ? low - TEXT_FLOOR : high < TEXT_CEILING ? high - TEXT_CEILING : 0;
  const side = Math.min(placeOf(pose, [0, 0, 0])[0], placeOf(pose, [0, rows, 0])[0]) - room.left;
  const along = Math.max(0, LEFT_EDGE - side);
  if (up === 0 && along === 0) {
    return pose;
  }
  // The grid goes up and to the right when the point in the middle of the picture goes down and to the left.
  const basis = cameraBasis(pose.yaw, pose.pitch);
  const unitOf = pose.height / 100;
  const moved = (axis: 0 | 1 | 2): number =>
    pose.target[axis] - (basis.up[axis] * up + basis.right[axis] * along) * unitOf;
  return { ...pose, target: [moved(0), moved(1), moved(2)] };
}

/** 0: the view from above. 1: the tilted view of the steps, or a lower view. */
export function tiltOf(pitch: number): number {
  const angle = clamp(finite(pitch, 90), PITCH_RANGE[0], PITCH_RANGE[1]);
  return smooth((TOP_VIEW.pitch - angle) / (TOP_VIEW.pitch - TILTED_VIEW.pitch));
}

/** The place of a point of the scene in the picture. */
export function placeOf(pose: OrbitPose, point: Vec3): Place {
  const [x, y] = project(pose, point);
  return [x * 100, -y * 100];
}

function shifted(place: Place, dx: number, dy: number): Place {
  return [place[0] + dx, place[1] + dy];
}

function between(a: Place, b: Place, k: number): Place {
  return [mix(a[0], b[0], k), mix(a[1], b[1], k)];
}

/** The large example is the same for every frame, so it is calculated one time. */
let largePairs: readonly (readonly [number, number])[] | null = null;
function largeMatches(): readonly (readonly [number, number])[] {
  if (largePairs === null) {
    const { pilotIds, flightIds } = largeIds(LARGE.pilots, LARGE.flights);
    largePairs = matchingPairs(pilotIds, flightIds);
  }
  return largePairs;
}

/**
 * What the heights of the posts show. A height can show one comparison only:
 * the two ids of a cell, or one attribute against a constant. A value that is
 * not a number gets a height from its place in the sorted list of values.
 */
type Heights =
  | { readonly kind: "ids" }
  | {
      readonly kind: "constant";
      readonly side: "pilot" | "flies";
      readonly attribute: "base" | "day";
      readonly constant: string;
      /** The different values and the constant, sorted. The height of a value is its place in this list. */
      readonly levels: readonly string[];
    }
  | { readonly kind: "none" };

/** World units of height between two neighbors in the sorted list of values. */
const LEVEL_STEP = 0.6;

function sortedLevels(values: readonly string[], constant: string): string[] {
  return [...new Set([...values, constant])].sort();
}

function heightsOf(recipe: Recipe & { readonly parts: number }, db: Database): Heights {
  if (recipe.parts === 0 || (recipe.parts === 1 && recipe.idMatch)) {
    return { kind: "ids" };
  }
  if (recipe.parts === 1 && recipe.baseOslo) {
    const levels = sortedLevels(
      db.pilots.map((pilot) => pilot.base),
      OSLO,
    );
    return { kind: "constant", side: "pilot", attribute: "base", constant: OSLO, levels };
  }
  if (recipe.parts === 1 && recipe.dayFri) {
    const levels = sortedLevels(
      db.flights.map((flight) => flight.day),
      FRI,
    );
    return { kind: "constant", side: "flies", attribute: "day", constant: FRI, levels };
  }
  return { kind: "none" };
}

/** The height of the post for a value that is compared with a constant. */
function levelOf(heights: Heights & { readonly kind: "constant" }, value: string): number {
  return (heights.levels.indexOf(value) + 1) * LEVEL_STEP;
}

/** One cell of the grid at one moment. */
interface Cell {
  readonly i: number;
  readonly j: number;
  /** The corner of the cell with the smallest x and y. */
  readonly x: number;
  readonly y: number;
  readonly pilot: Pilot;
  readonly flight: Flight;
  /** From 0 to 1: the cell is a part of the product. */
  readonly exists: number;
  readonly passes: boolean;
  /** From 0 to 1: the test has shown that the cell passes. */
  readonly hit: number;
  /** From 0 to 1: the test has shown that the cell fails. */
  readonly miss: number;
  /** From 0 to 1: how far the posts of the cell are up. */
  readonly rise: number;
  readonly picked: boolean;
  readonly marked: boolean;
}

/** Everything that the builders below need. */
interface Setup {
  readonly params: Params;
  readonly pose: OrbitPose;
  readonly tilt: number;
  readonly db: Database;
  readonly algebra: Algebra;
  readonly recipe: Recipe & { readonly parts: number };
  readonly columns: number;
  readonly rows: number;
  /** The place of each pilot and of each row of flies on its axis. */
  readonly pilotAt: readonly number[];
  readonly flightAt: readonly number[];
  /** The index of the pilot and of the row of flies that are pointed at, or -1. */
  readonly pickP: number;
  readonly pickF: number;
  /** The slot of each pilot and of each row of flies: the value that points at it. */
  readonly pilotSlots: readonly number[];
  readonly flightSlots: readonly number[];
  readonly quiz: number;
  /** The question whose answer the picture shows: the open question, or the question in review. 0: none. */
  readonly asked: number;
  /** The marks of that question. */
  readonly marks: number;
  readonly marksKey: "marks4" | "marks7";
  readonly large: boolean;
  /** True: the condition is exactly pilot.id = flies.id. */
  readonly comparesIds: boolean;
  readonly heights: Heights;
  /** From 0 to 1: how far the posts are up. 0 if the heights can show nothing for this condition. */
  readonly posts: number;
  readonly missing: readonly number[];
  readonly cells: readonly Cell[];
  /** From 0 to 1 for each attribute of pilot and of flies: how much of its text shows. */
  readonly shownPilot: readonly number[];
  readonly shownFlies: readonly number[];
  /** From 0 to 1 for each attribute: how much room its text takes. A hidden text gives its room to the others. */
  readonly roomPilot: readonly number[];
  readonly roomFlies: readonly number[];
}

/** How much of each attribute shows, and how much room its text takes, from 0 to 1. */
interface Shown {
  readonly pilot: readonly number[];
  readonly flies: readonly number[];
  readonly pilotRoom: readonly number[];
  readonly fliesRoom: readonly number[];
}

/**
 * The tables show all attributes. At the axes, a tuple shows only its id and
 * its name (pilot) or its code (flies). The attributes base and day come with
 * `more`, or with a condition that reads them.
 */
function shownAttributes(recipe: Recipe, axes: number, more: number): Shown {
  // First the other texts make room. Then the new text comes in, so that no two texts lie on each other.
  const base = recipe.baseOslo ? 1 : unit(more);
  const day = recipe.dayFri ? 1 : unit(more);
  const room = (k: number): number => smooth(k * 2);
  const text = (k: number): number => smooth(k * 2 - 1);
  // A text that has no place at the axis fades out when the first tuple of its table starts to move.
  // The tuples of pilot move in the first half of `axes`, those of flies in the second half.
  const inPilot = 1 - smooth(axes * 10);
  const inFlies = 1 - smooth(axes * 10 - 5);
  return {
    pilot: [1, 1, Math.max(text(base), inPilot), inPilot],
    flies: [1, 1, Math.max(text(day), inFlies)],
    pilotRoom: [1, 1, room(base), 0],
    fliesRoom: [1, 1, room(day)],
  };
}

function setup(params: Params): Setup {
  const large = isOn(params.large);
  const db = database({
    extraPilot: isOn(params.extraPilot),
    extraFlight: isOn(params.extraFlight),
    removeFlight: isOn(params.removeFlight),
  });
  // The large example has only ids, so it always shows the join on the id.
  const chosen: Recipe = large
    ? { idMatch: true, baseOslo: false, dayFri: false, any: false, negate: false }
    : {
        idMatch: isOn(params.idMatch),
        baseOslo: isOn(params.baseOslo),
        dayFri: isOn(params.dayFri),
        any: isOn(params.any),
        negate: isOn(params.negate),
      };
  const parts = [chosen.idMatch, chosen.baseOslo, chosen.dayFri].filter(Boolean).length;
  const recipe = { ...chosen, parts };
  const projection = (["all", "without-flies-id", "pilot-only"] as const)[
    whole(params.projection, 0, 2)
  ];
  const theta = conditionOf(recipe);
  const result = algebra(db, theta, projection ?? "all");
  // The cells that pass without the part base = "Oslo", while that part comes to the condition.
  const narrow = smooth(unit(params.narrow));
  const before = recipe.baseOslo && narrow < 1 ? conditionOf({ ...recipe, baseOslo: false }) : null;
  const wider = before === null ? null : algebra(db, before, "all").kept;

  const columns = db.pilots.length;
  const rows = db.flights.length;
  const pilotAt = places(columns, orderOf(params.order));
  const flightAt = places(rows, orderOf(params.order));
  // A slot that is not in the data now points at nothing.
  const pilotSlots = db.pilots.map((pilot) => PILOT_SLOTS.indexOf(pilot));
  const flightSlots = db.flights.map((flight) => FLIGHT_SLOTS.indexOf(flight));
  const pickP = large ? -1 : pilotSlots.indexOf(whole(params.pickP, -1, PILOT_SLOTS.length - 1));
  const pickF = large ? -1 : flightSlots.indexOf(whole(params.pickF, -1, FLIGHT_SLOTS.length - 1));
  const quiz = whole(params.quiz, 0, 2);
  // An open question shows its own answer. Each question has its own marks.
  const asked = quiz > 0 ? quiz : whole(params.review, 0, 2);
  const marksKey = quiz === 2 ? "marks7" : "marks4";
  const ownMarks = asked === 0 ? 0 : asked === 2 ? params.marks7 : params.marks4;
  const marks = clamp(Math.trunc(finite(ownMarks, 0)), 0, MARK_LIMIT);

  const fill = unit(params.fill);
  const sift = theta === null ? 0 : unit(params.sift);
  const heights = heightsOf(recipe, db);
  const posts = heights.kind === "none" || large ? 0 : unit(params.posts);
  const missing = db.pilots
    .map((pilot, i) => (db.flights.some((flight) => flight.id === pilot.id) ? -1 : i))
    .filter((i) => i >= 0);

  const cells: Cell[] = [];
  db.pilots.forEach((pilot, i) => {
    db.flights.forEach((flight, j) => {
      const passes = result.kept[i]?.[j] === true;
      const swept = smooth(staggered(sift, j, rows, 1.6));
      // From 0 to 1: how far the cell is in the result.
      const stays = passes ? 1 : wider?.[i]?.[j] === true ? 1 - narrow : 0;
      cells.push({
        i,
        j,
        x: pilotAt[i] ?? i,
        y: flightAt[j] ?? j,
        pilot,
        flight,
        exists: unit(fill * columns * rows - (i * rows + j)),
        passes,
        hit: swept * stays,
        miss: swept * (1 - stays),
        rise: smooth(staggered(posts, j, rows, 2.5)),
        picked: (pickP === i || pickP < 0) && (pickF === j || pickF < 0) && pickP + pickF > -2,
        marked: hasMark(marks, i, j),
      });
    });
  });

  const shown = shownAttributes(recipe, unit(params.axes), unit(params.more));

  // The tallest post that this data can have. The large example has no posts.
  const tallest =
    heights.kind === "none" || large
      ? 0
      : HEIGHT_PER_ID * Math.max(...db.pilots.map((pilot) => pilot.id));
  // The left end of the text at the left corners: the id of a row of flies, or the title of pilot.
  const fliesDepth =
    ID_WIDTH - FLIES_END + shown.fliesRoom.reduce((sum, part) => sum + part, -1) * FLIES_STEP;
  // The last line of the text of a pilot, below the front edge of the grid.
  const stackDepth =
    STACK_TOP + (large ? 0 : shown.pilotRoom.reduce((sum, part) => sum + part, -1) * STACK_STEP);

  return {
    params,
    pose: fittedPose(
      params.yaw,
      params.pitch,
      large ? LARGE_AREA.width : columns,
      large ? LARGE_AREA.depth : rows,
      {
        below: stackDepth,
        above: TITLE_ABOVE,
        left: large ? LARGE_TEXT_WIDTH : Math.max(fliesDepth, PILOT_TITLE_LEFT),
        posts: tallest,
      },
    ),
    tilt: tiltOf(params.pitch),
    db,
    algebra: result,
    recipe,
    columns,
    rows,
    pilotAt,
    flightAt,
    pickP,
    pickF,
    pilotSlots,
    flightSlots,
    quiz,
    asked,
    marks,
    marksKey,
    large,
    comparesIds: recipe.idMatch && parts === 1 && !recipe.negate,
    heights,
    posts,
    missing,
    cells,
    shownPilot: shown.pilot,
    shownFlies: shown.flies,
    roomPilot: shown.pilotRoom,
    roomFlies: shown.fliesRoom,
  };
}

/**
 * The order that the picture shows: the nearest whole order. Between two
 * orders the rows lie on each other, and that picture cannot be read.
 */
export function orderOf(value: number): number {
  return Math.round(clamp(finite(value, 0), 0, ORDER_MAX));
}

/** The area of the large example on the ground. It is the area of the small example without changes. */
const LARGE_AREA = { width: 5, depth: 6 } as const;

/** The largest value of `order`. Each whole number up to it is one fixed order of the rows. */
export const ORDER_MAX = 3;

/** Four thin boxes around a rectangle on the ground. */
function frame(
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  top: number,
  width: number,
  box: Pick<Box, "tone" | "fade" | "toward">,
): Box[] {
  const z = top - 0.005;
  const along = (y: number): Box => ({
    center: [(x0 + x1) / 2, y, z],
    size: [x1 - x0 + width, width, 0.01],
    clear: 0,
    ...box,
  });
  const up = (x: number): Box => ({
    center: [x, (y0 + y1) / 2, z],
    size: [width, y1 - y0 - width, 0.01],
    clear: 0,
    ...box,
  });
  return [along(y0), along(y1), up(x0), up(x1)];
}

/** How clear the posts are that the step is not about. */
const ASIDE = 0.8;
/** How clear the posts are that wait for the test of the condition. */
const WAITING = 0.6;

/** From 0 to 1: how much the picture is about the pilots without a row in flies. 0 if there are none. */
function missingMark(s: Setup): number {
  return s.comparesIds && s.missing.length > 0 ? unit(s.params.spot) : 0;
}

/**
 * How clear the posts of a cell are. The posts that the picture is about are
 * solid, and the others are like dark glass:
 *
 * - With a cell, a column or a row that is pointed at, only its posts are solid.
 * - While the test runs, the rows that wait are clear. The row that is tested
 *   and the cells that pass are solid.
 * - With the mark on the pilots without a row in flies, the kept cells are clear.
 */
function clearOf(s: Setup, cell: Cell): number {
  const sift = unit(s.params.sift);
  const tested = cell.hit + cell.miss;
  const waits = s.recipe.parts === 0 ? 0 : smooth(sift * 8) * (1 - smooth(tested * 6));
  const all = Math.max(WAITING * waits, cell.passes ? ASIDE * missingMark(s) : 0);
  const somePick = s.pickP >= 0 || s.pickF >= 0;
  return somePick ? mix(all, cell.picked ? 0 : ASIDE, unit(s.params.focus)) : all;
}

/** A post from the ground to a height. */
function post(x: number, y: number, height: number, tone: Tone, clear: number): Box[] {
  if (height < 0.004 || clear > 0.996) {
    return [];
  }
  return [
    {
      center: [x, y, height / 2],
      size: [POST_WIDTH, POST_WIDTH, height],
      tone,
      fade: 0,
      clear,
    },
  ];
}

/** The two posts of a cell for its two ids. `up` is from 0 to 1: how far they are up. */
function idPosts(cell: Cell, up: number, clear: number): Box[] {
  const y = cell.y + 0.5;
  return [
    ...post(cell.x + PILOT_POST[0], y, cell.pilot.id * HEIGHT_PER_ID * up, "pilot", clear),
    ...post(cell.x + FLIES_POST[0], y, cell.flight.id * HEIGHT_PER_ID * up, "flies", clear),
  ];
}

/** The posts of a cell that stand now. A cell that fails the test loses them. */
function cellPosts(s: Setup, cell: Cell): Box[] {
  if (s.posts <= 0) {
    return [];
  }
  const up = cell.rise * (1 - cell.miss);
  if (s.heights.kind === "constant") {
    // One post for the attribute that is compared with the constant.
    const { side } = s.heights;
    const height = levelOf(s.heights, side === "pilot" ? cell.pilot.base : cell.flight.day) * up;
    return post(cell.x + 0.5, cell.y + 0.5, height, side, clearOf(s, cell));
  }
  return idPosts(cell, up, clearOf(s, cell));
}

/** How far the posts of the pilots without a row in flies are back. */
function returnRise(s: Setup): number {
  return s.comparesIds ? unit(s.params.spot) * smooth(s.posts) : 0;
}

/** The posts of a cell of a pilot without a row in flies. They come back to show the height that no row of flies has. */
function returnedPosts(s: Setup, cell: Cell): Box[] {
  const up = returnRise(s);
  return up <= 0.003 || !s.missing.includes(cell.i) ? [] : idPosts(cell, up, clearOf(s, cell));
}

/** The outline of a box in the picture. */
function outlineOf(pose: OrbitPose, box: Box): Place[] {
  const corners: Place[] = [];
  for (const dx of [-0.5, 0.5]) {
    for (const dy of [-0.5, 0.5]) {
      for (const dz of [-0.5, 0.5]) {
        corners.push(
          placeOf(pose, [
            box.center[0] + dx * box.size[0],
            box.center[1] + dy * box.size[1],
            box.center[2] + dz * box.size[2],
          ]),
        );
      }
    }
  }
  return hull(corners);
}

function gridBoxes(s: Setup): Box[] {
  const boxes: Box[] = [];
  const { posts, heights } = s;
  // The area of the product, before its cells exist.
  const axes = unit(s.params.axes);
  if (axes > 0.003) {
    boxes.push(...frame([0, 0, s.columns, s.rows], 0.005, LINE, { tone: "line", fade: 1 - axes }));
  }
  const spot = unit(s.params.spot);
  const somePick = s.pickP >= 0 || s.pickF >= 0;

  for (const cell of s.cells) {
    const rect = [cell.x + GAP, cell.y + GAP, cell.x + 1 - GAP, cell.y + 1 - GAP] as const;
    const midX = cell.x + 0.5;
    const midY = cell.y + 0.5;

    // The floor of the cell: a pilot half and a flies half. The posts take their place when they are up.
    const base = 0.28 * cell.exists * (1 - posts);
    const kept = 0.82 * (1 - 0.75 * posts) * (1 - 0.7 * missingMark(s));
    const floor = mix(mix(base, kept, cell.hit), 0, cell.miss);
    if (floor > 0.003) {
      const half = (1 - 2 * GAP) / 2;
      boxes.push({
        center: [cell.x + GAP + half / 2, midY, -0.01],
        size: [half, 1 - 2 * GAP, 0.02],
        tone: "pilot",
        fade: 1 - floor,
        clear: 0,
      });
      boxes.push({
        center: [cell.x + 1 - GAP - half / 2, midY, -0.01],
        size: [half, 1 - 2 * GAP, 0.02],
        tone: "flies",
        fade: 1 - floor,
        clear: 0,
      });
    }

    // The outline comes with the cell. A cell of the result gets the result color.
    if (cell.exists > 0.003) {
      boxes.push(
        ...frame(
          rect,
          0.01,
          mix(LINE, 0.045, cell.hit),
          cell.exists < 1
            ? { tone: "line", fade: 1 - cell.exists }
            : { tone: "result", fade: 1 - cell.hit * (1 - 0.7 * missingMark(s)), toward: "line" },
        ),
      );
    }

    // The posts. A cell that fails the test loses them.
    if (posts > 0) {
      boxes.push(...cellPosts(s, cell));

      // A bar joins two posts that are level.
      const level = s.comparesIds ? cell.hit * cell.rise * (1 - spot) : 0;
      if (heights.kind !== "constant" && level > 0.01 && cell.pilot.id === cell.flight.id) {
        const top = cell.pilot.id * HEIGHT_PER_ID * cell.rise * (1 - cell.miss);
        boxes.push({
          center: [midX, midY, top + 0.035],
          size: [FLIES_POST[0] - PILOT_POST[0] + POST_WIDTH + 0.16, 0.12, 0.07],
          tone: "test",
          fade: 0,
          clear: 1 - level * (1 - clearOf(s, cell)),
        });
      }
    }
    boxes.push(...returnedPosts(s, cell));

    // The mark of the person on a cell that the person expects in the result.
    // In the tilted view it goes around the two posts, because they hide the middle of the cell.
    if (cell.marked) {
      const side = mix(0.17, 0.36, s.tilt * posts);
      boxes.push(
        ...frame([midX - side, midY - side, midX + side, midY + side], 0.03, 0.05, {
          tone: "text",
          fade: 0.25,
        }),
      );
    }
  }

  // The constant of the comparison: lines at its height. A post that ends on a line passes.
  if (posts > 0.003 && heights.kind === "constant") {
    const z = levelOf(heights, heights.constant) * smooth(posts);
    const line = { tone: "test", fade: 0.15, clear: 0 } as const;
    boxes.push(...frame([0, 0, s.columns, s.rows], z + 0.005, 0.035, line));
    if (heights.side === "pilot") {
      for (let j = 0; j < s.rows; j += 1) {
        boxes.push({ center: [s.columns / 2, j + 0.5, z], size: [s.columns, 0.03, 0.03], ...line });
      }
    } else {
      for (let i = 0; i < s.columns; i += 1) {
        boxes.push({ center: [i + 0.5, s.rows / 2, z], size: [0.03, s.rows, 0.03], ...line });
      }
    }
  }

  // The pilots without a row in flies: their posts come back, and a line shows the height that no row of flies has.
  if (spot > 0.003 && s.comparesIds) {
    for (const i of s.missing) {
      const pilot = s.db.pilots[i];
      const x = s.pilotAt[i];
      if (pilot === undefined || x === undefined) {
        continue;
      }
      // The line is as high as the posts of this pilot.
      const height = pilot.id * HEIGHT_PER_ID * returnRise(s);
      boxes.push({
        center: [x + 0.5, mix(0.15, s.rows / 2, spot), height],
        size: [0.05, (s.rows - 0.3) * spot, 0.05],
        tone: "test",
        fade: 0,
        clear: 0,
      });
    }
  }

  // The pilot, the row or the cell that is pointed at.
  // The frame comes with the grid. Before that, the bold text in the table shows the tuple.
  const gridIn = smooth(unit(s.params.axes));
  const focus = unit(s.params.focus);
  if (somePick && gridIn > 0 && focus > 0.003) {
    const x0 = s.pickP < 0 ? 0 : (s.pilotAt[s.pickP] ?? 0);
    const x1 = s.pickP < 0 ? s.columns : x0 + 1;
    const y0 = s.pickF < 0 ? 0 : (s.flightAt[s.pickF] ?? 0);
    const y1 = s.pickF < 0 ? s.rows : y0 + 1;
    boxes.push(
      ...frame([x0, y0, x1, y1], 0.02, 0.05, {
        tone: "text",
        fade: 1 - gridIn * focus,
        // When the focus goes, the frame goes back to the line that is there without it.
        ...(focus < 1 ? { toward: "line" } : {}),
      }),
    );
  }
  return farFirst(s.pose, boxes);
}

/** The boxes that are like glass, the far ones first, after the solid boxes. The stage draws them in this order. */
function farFirst(pose: OrbitPose, boxes: readonly Box[]): Box[] {
  const depth = ({ center: [x, y] }: Box): number => nearness(pose, [x, y, 0]);
  return [
    ...boxes.filter((box) => box.clear === 0),
    ...boxes.filter((box) => box.clear > 0).sort((a, b) => depth(a) - depth(b)),
  ];
}

/** The large example: one area for all cells, and one small mark for each kept cell. */
function largeBoxes(s: Setup): Box[] {
  const { width, depth } = LARGE_AREA;
  const fill = unit(s.params.fill);
  const sift = smooth(s.params.sift);
  const boxes: Box[] = [
    {
      center: [width / 2, depth / 2, -0.01],
      size: [width, depth, 0.02],
      tone: "line",
      fade: 1 - 0.5 * fill,
      clear: 0,
    },
    ...frame([0, 0, width, depth], 0.01, LINE, { tone: "line", fade: 0 }),
  ];
  if (sift <= 0) {
    return boxes;
  }
  const order = orderOf(s.params.order);
  const pilotAt = places(LARGE.pilots, order);
  const flightAt = places(LARGE.flights, order);
  const perUnit = LARGE.pilots / width;
  for (const [i, j] of largeMatches()) {
    boxes.push({
      center: [((pilotAt[i] ?? i) + 0.5) / perUnit, ((flightAt[j] ?? j) + 0.5) / perUnit, 0.02],
      size: [0.035, 0.035, 0.02],
      tone: "result",
      fade: 1 - sift,
      clear: 0,
    });
  }
  return boxes;
}

function label(
  key: string,
  at: Place,
  text: string,
  tone: Tone,
  style: LabelStyle,
  options: { anchor?: Label["anchor"]; strength?: number; strong?: boolean } = {},
): Label {
  return {
    key,
    at,
    text,
    tone,
    style,
    anchor: options.anchor ?? "middle",
    strength: unit(options.strength ?? 1),
    strong: options.strong ?? false,
  };
}

/** The number of the last line in the stack of a pilot. The first line has the number 0. */
function lastRow(s: Setup): number {
  return s.roomPilot.reduce((sum, room) => sum + room, -1);
}

/** The line of the attribute k in the stack of a pilot. A hidden attribute takes no line: it is on the last line. */
function pilotRow(s: Setup, k: number): number {
  return Math.min(
    lastRow(s),
    s.roomPilot.slice(0, k).reduce((sum, room) => sum + room, 0),
  );
}

/** Where the text of the attribute k of flies ends, from the left edge of the grid. A hidden attribute takes no room. */
function fliesColumn(s: Setup, k: number): number {
  const after = s.roomFlies.slice(k + 1).reduce((sum, room) => sum + room, 0);
  return FLIES_END - after * FLIES_STEP;
}

/** The strength of a text that the picture is not about at this moment. */
const QUIET = 0.65;

/** The strength of the text of pilot i, and of the row j of flies: full for the tuples that the picture is about. */
function pilotLight(s: Setup, i: number): number {
  const all = s.missing.includes(i) ? 1 : mix(1, QUIET, missingMark(s));
  return s.pickP < 0 ? all : mix(all, s.pickP === i ? 1 : QUIET, unit(s.params.focus));
}
function flightLight(s: Setup, j: number): number {
  return s.pickF < 0 || s.pickF === j ? 1 : mix(1, QUIET, unit(s.params.focus));
}

/** The strength of an attribute: full for the name of a tuple and for the attributes that the condition reads. */
function attributeLight(s: Setup, name: string): number {
  const { parts, idMatch, baseOslo, dayFri } = s.recipe;
  const quiet =
    parts > 0 &&
    ((name === "id" && !idMatch) || (name === "base" && !baseOslo) || (name === "day" && !dayFri));
  return quiet ? QUIET : 1;
}

/**
 * The progress of one part of the table pilot on the way to its axis, in the
 * first half of the move. The parts go down, so the last line of the table
 * goes first, and then the names of the attributes and the title follow.
 * Thus no text goes over another one.
 */
function pilotMove(s: Setup, part: number | "names" | "title"): number {
  // The large example shows no tuples.
  const lines = s.large ? 0 : s.columns;
  const turn = part === "title" ? lines + 1 : part === "names" ? lines : lines - 1 - part;
  return smooth(staggered(unit(unit(s.params.axes) * 2), turn, lines + 2, 2.5));
}

/** The places of the values of pilot i: in the table pilot at first, then in a stack under its column. */
function pilotPlaces(s: Setup, i: number): Place[] {
  const moved = pilotMove(s, i);
  const anchor = placeOf(s.pose, [(s.pilotAt[i] ?? i) + 0.5, 0, 0]);
  return PILOT_TABLE.columns.map((column, k) =>
    between(
      [column, PILOT_TABLE.top + i * PILOT_TABLE.step],
      shifted(anchor, 0, STACK_TOP + pilotRow(s, k) * STACK_STEP),
      moved,
    ),
  );
}

/** The places of the values of the row j of flies: in the table flies at first, then at the left of its row. */
function flightPlaces(s: Setup, j: number): Place[] {
  // The tuples of flies go to their axis in the second half of the move.
  const moved = smooth(staggered(unit(unit(s.params.axes) * 2 - 1), j, s.rows, 2.5));
  const anchor = placeOf(s.pose, [0, (s.flightAt[j] ?? j) + 0.5, 0]);
  return FLIES_TABLE.columns.map((column, k) =>
    between(
      [column, FLIES_TABLE.top + j * FLIES_TABLE.step],
      shifted(anchor, fliesColumn(s, k), 0),
      moved,
    ),
  );
}

/** The rectangle around some places, with a margin at each side. */
function around(
  places: readonly Place[],
  margin: { left: number; right: number; up: number; down: number },
): Place[] {
  const xs = places.map((place) => place[0]);
  const ys = places.map((place) => place[1]);
  const x0 = Math.min(...xs) - margin.left;
  const x1 = Math.max(...xs) + margin.right;
  const y0 = Math.min(...ys) - margin.up;
  const y1 = Math.max(...ys) + margin.down;
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

/** The two tables. Each tuple moves from its table to its place on an axis of the grid. */
function axisLabels(s: Setup): Label[] {
  const labels: Label[] = [];
  const axes = unit(s.params.axes);
  // The large example has its own area, and only the ids.
  const width = s.large ? LARGE_AREA.width : s.columns;
  const depth = s.large ? LARGE_AREA.depth : s.rows;
  const corner = placeOf(s.pose, [0, 0, 0]);
  const far = placeOf(s.pose, [0, depth, 0]);
  const front = placeOf(s.pose, [width / 2, 0, 0]);
  const pilotNames = s.large ? PILOT_ATTRIBUTES.slice(0, 1) : PILOT_ATTRIBUTES;
  const fliesNames = s.large ? FLIES_ATTRIBUTES.slice(0, 1) : FLIES_ATTRIBUTES;
  // The tuples of pilot go to their axis first, then the tuples of flies.
  const pilotNamesMove = pilotMove(s, "names");
  const pilotTitleMove = pilotMove(s, "title");
  const fliesWhole = smooth(unit(axes * 2 - 1));

  // The names of the relations and of their attributes.
  labels.push(
    label(
      "pilot",
      between(
        [PILOT_TABLE.title, PILOT_TABLE.top - 14],
        shifted(corner, -14, STACK_TOP + (s.large ? 0 : lastRow(s) * 0.5 * STACK_STEP)),
        pilotTitleMove,
      ),
      "pilot",
      "pilot",
      "title",
      { anchor: "end" },
    ),
    label(
      "flies",
      between(
        [FLIES_TABLE.title, FLIES_TABLE.top - 14],
        shifted(far, FLIES_END, -TITLE_ABOVE),
        fliesWhole,
      ),
      "flies",
      "flies",
      "title",
      { anchor: "end" },
    ),
  );
  pilotNames.forEach((name, k) => {
    labels.push(
      label(
        `pilot.${name}`,
        between(
          [PILOT_TABLE.columns[k] ?? 0, PILOT_TABLE.top - PILOT_TABLE.step],
          shifted(corner, -7.5, STACK_TOP + pilotRow(s, k) * STACK_STEP),
          pilotNamesMove,
        ),
        name,
        "pilot",
        "name",
        { strength: (s.shownPilot[k] ?? 1) * attributeLight(s, name) },
      ),
    );
  });
  fliesNames.forEach((name, k) => {
    labels.push(
      label(
        `flies.${name}`,
        between(
          [FLIES_TABLE.columns[k] ?? 0, FLIES_TABLE.top - FLIES_TABLE.step],
          shifted(far, s.large ? FLIES_END : fliesColumn(s, k), -NAMES_ABOVE),
          fliesWhole,
        ),
        name,
        "flies",
        "name",
        { anchor: "end", strength: (s.shownFlies[k] ?? 1) * attributeLight(s, name) },
      ),
    );
  });

  if (s.large) {
    labels.push(
      label(
        "large.pilots",
        shifted(front, 0, STACK_TOP + 1),
        `${grouped(LARGE.pilots)} pilots`,
        "pilot",
        "value",
      ),
      label(
        "large.flights",
        shifted(placeOf(s.pose, [0, depth / 2, 0]), FLIES_END, 0),
        `${grouped(LARGE.flights)} flights`,
        "flies",
        "value",
        { anchor: "end" },
      ),
    );
    return labels;
  }

  s.db.pilots.forEach((pilot, i) => {
    const at = pilotPlaces(s, i);
    PILOT_ATTRIBUTES.forEach((name, k) => {
      const light = Math.min(pilotLight(s, i), attributeLight(s, name));
      labels.push(
        label(`pilot.${pilot.id}.${k}`, at[k] ?? [0, 0], String(pilot[name]), "pilot", "value", {
          strength: light * (s.shownPilot[k] ?? 1),
          strong: s.pickP === i,
        }),
      );
    });
  });
  s.db.flights.forEach((flight, j) => {
    const at = flightPlaces(s, j);
    FLIES_ATTRIBUTES.forEach((name, k) => {
      const light = Math.min(flightLight(s, j), attributeLight(s, name));
      labels.push(
        label(
          `flies.${flight.code}.${flight.day}.${k}`,
          at[k] ?? [0, 0],
          String(flight[name]),
          "flies",
          "value",
          {
            anchor: "end",
            strength: light * (s.shownFlies[k] ?? 1),
            strong: s.pickF === j,
          },
        ),
      );
    });
  });
  return labels;
}

/**
 * From 0 to 1: how near the turn is to one of its ends. It is 0 from the turn
 * of the steps to the turn 0. Near an end, the posts come to the place of the
 * count, so the count goes away from them.
 */
function farTurn(yaw: number): number {
  const turn = finite(yaw, 0);
  const left = (TILTED_VIEW.yaw - turn) / (TILTED_VIEW.yaw - YAW_RANGE[0]);
  return unit(Math.max(turn / YAW_RANGE[1], left));
}

/** The text at the right side of the picture: the count, the cell that is pointed at, and the key of the posts. */
function sideLabels(s: Setup, counts: Counts, guess: number | null): Label[] {
  const labels: Label[] = [];
  const { posts, heights } = s;
  // The result table takes the place of this text. When the table is hidden, it goes first, and then this text comes back.
  const free = 1 - unit(s.params.result * 8) * (1 - unit(unit(s.params.dim) * 2 - 1));
  if (free <= 0) {
    return labels;
  }

  // The count of tuples.
  if (counts.shown > 0) {
    // Before the test removes a cell, the count is the size of the product, not of the formula above it.
    const waits = counts.remaining === counts.cells && unit(s.params.sift) < 1;
    const ofProduct = s.recipe.parts > 0 && (s.quiz > 0 || waits);
    const text =
      s.recipe.parts === 0 || ofProduct
        ? `${grouped(counts.shown)} tuples`
        : `${grouped(counts.cells)} → ${grouped(counts.remaining)} tuples`;
    const x = mix(SIDE_MIDDLE, COMPARED[0], s.large ? 0 : s.tilt * farTurn(s.params.yaw));
    if (ofProduct) {
      labels.push(label("count.of", [x, -32], "the product:", "muted", "note", { strength: free }));
    }
    labels.push(label("count", [x, -26], text, "text", "count", { strength: free }));
    // The answer is about the small example.
    if (guess !== null && !s.large) {
      labels.push(
        label("guess", [x, -19.6], `your answer: ${grouped(guess)}`, "muted", "note", {
          strength: free,
        }),
      );
    }
  }

  if (s.large) {
    const note = (key: string, y: number, text: string): Label =>
      label(key, [SIDE_MIDDLE, y], text, "muted", "note", { strength: free });
    labels.push(
      note("large.note", -13, "The large example has only ids."),
      note("large.condition", -7.8, "The condition is pilot.id = flies.id."),
    );
    return labels;
  }

  const cell = s.cells.find(({ i, j }) => i === s.pickP && j === s.pickF);
  // The heights can show one comparison. In the tilted view, it takes the place of the 7 values.
  const tilted = heights.kind === "none" ? 0 : s.tilt;
  if (cell !== undefined && cell.exists === 1) {
    const strength = free * unit(s.params.focus);
    labels.push(...cardLabels(s, cell, strength * unit(1 - tilted * 2)));
    labels.push(...comparisonLabels(s, cell, strength * unit(tilted * 2 - 1)));
  }

  // What the heights mean. The comparison names its two attributes, so it needs no key.
  const key = posts * s.tilt * free * (cell === undefined ? 1 : 1 - unit(s.params.focus));
  const note = (id: string, line: number, text: string, tone: Tone, strength: number): Label =>
    label(id, [COMPARED[0], 34.6 + line * 5.2], text, tone, "note", { strength });
  if (heights.kind === "ids") {
    labels.push(note("key.ids", 0, "height = id", "text", key));
  }
  if (heights.kind === "constant") {
    labels.push(
      note("key.value", 0, `height = ${heights.attribute}`, heights.side, key),
      note("key.level", 1, `lines = “${heights.constant}”`, "test", key),
    );
  }
  // The person wants posts, but the condition has more than one comparison.
  // The note is there in each view: from above, too, the control then changes nothing.
  if (heights.kind === "none") {
    const wanted = unit(s.params.posts) * free;
    labels.push(
      note("key.none", 0, "The height can show", "muted", wanted),
      note("key.none.2", 1, "one comparison only.", "muted", wanted),
    );
  }
  return labels.filter((item) => item.strength > 0.003);
}

/** The 7 values of a cell. */
function cardLabels(s: Setup, cell: Cell, strength: number): Label[] {
  const names = s.algebra.product.attributes;
  const { pilot, flight } = cell;
  const values = [
    pilot.id,
    pilot.name,
    pilot.base,
    pilot.hours,
    flight.id,
    flight.code,
    flight.day,
  ];
  const top = -9;
  // The tilted grid needs more of the width, so the card goes to the right.
  const x = mix(SIDE_MIDDLE, COMPARED[0], s.tilt);
  return [
    label("card", [x, top - 6.4], `one cell: ${values.length} values`, "muted", "note", {
      strength,
    }),
    ...values.flatMap((value, k) => {
      const tone: Tone = k < 4 ? "pilot" : "flies";
      // A small gap between the values of pilot and the values of flies.
      const y = top + k * STACK_STEP + (k < 4 ? 0 : 1.6);
      return [
        label(`card.name.${k}`, [x - 1.4, y], names[k] ?? "", tone, "name", {
          anchor: "end",
          strength,
        }),
        label(`card.value.${k}`, [x + 1.4, y], String(value), tone, "value", {
          anchor: "start",
          strength,
        }),
      ];
    }),
  ];
}

/** The comparison that the heights of the posts show, for one cell. */
function comparisonLabels(s: Setup, { pilot, flight }: Cell, strength: number): Label[] {
  const { heights } = s;
  if (heights.kind === "none") {
    return [];
  }
  const sides =
    heights.kind === "constant"
      ? ({
          left: heights.side === "pilot" ? pilot.base : flight.day,
          leftName: heights.attribute,
          leftTone: heights.side,
          right: `“${heights.constant}”`,
          rightName: "",
          rightTone: "test",
          equal: (heights.side === "pilot" ? pilot.base : flight.day) === heights.constant,
        } as const)
      : ({
          left: String(pilot.id),
          leftName: "pilot.id",
          leftTone: "pilot",
          right: String(flight.id),
          rightName: "flies.id",
          rightTone: "flies",
          equal: pilot.id === flight.id,
        } as const);
  const [x, y] = COMPARED;
  const beside = 5.4;
  // A word is longer than an id. At the size of an id, it goes over the edge of the picture.
  const size = heights.kind === "constant" ? "count" : "big";
  const below = y + 7.4;
  return [
    label("card.left", [x - beside, y], sides.left, sides.leftTone, size, {
      anchor: "end",
      strength,
    }),
    label("card.sign", [x, y], sides.equal ? "=" : "≠", "test", size, { strength }),
    label("card.right", [x + beside, y], sides.right, sides.rightTone, size, {
      anchor: "start",
      strength,
    }),
    label("card.left.name", [x - beside, below], sides.leftName, sides.leftTone, "name", {
      anchor: "end",
      strength,
    }),
    label("card.right.name", [x + beside, below], sides.rightName, sides.rightTone, "name", {
      anchor: "start",
      strength: sides.rightName === "" ? 0 : strength,
    }),
  ];
}

/** The numbers at the tops of posts: for the cell that is pointed at, and for a pilot without a row in flies. */
function postLabels(s: Setup): Label[] {
  const { posts, heights } = s;
  // The large example has no posts.
  if (s.large || posts <= 0.01) {
    return [];
  }
  const labels: Label[] = [];
  // The constant of the comparison, at the height of its lines.
  if (heights.kind === "constant") {
    const z = levelOf(heights, heights.constant) * smooth(posts);
    labels.push(
      label(
        "level",
        shifted(placeOf(s.pose, [s.columns, 0, z]), 1.5, 0),
        `“${heights.constant}”`,
        "test",
        "mark",
        { anchor: "start", strength: posts * s.tilt },
      ),
    );
  }

  const cell = s.cells.find(({ i, j }) => i === s.pickP && j === s.pickF);
  if (cell !== undefined) {
    const up = cell.rise * (1 - cell.miss);
    const strength = unit(up * 3) * s.tilt * unit(s.params.focus);
    // The place above a point of the cell.
    const above = (x: number, height: number): Place =>
      shifted(placeOf(s.pose, [cell.x + x, cell.y + 0.5, height * up]), 0, -3.2);
    if (heights.kind === "constant") {
      const value = heights.side === "pilot" ? cell.pilot.base : cell.flight.day;
      labels.push(
        label("top.value", above(0.5, levelOf(heights, value)), value, heights.side, "mark", {
          strength,
        }),
      );
    }
    if (heights.kind === "ids") {
      const { pilot, flight } = cell;
      const pilotTop = above(PILOT_POST[0], pilot.id * HEIGHT_PER_ID);
      const fliesTop = above(FLIES_POST[0], flight.id * HEIGHT_PER_ID);
      labels.push(
        // The two numbers go away from each other, so that they do not touch when the posts are level.
        label("top.pilot", shifted(pilotTop, 1.2, 0), String(pilot.id), "pilot", "mark", {
          anchor: "end",
          strength,
        }),
        label("top.flies", shifted(fliesTop, -1.2, 0), String(flight.id), "flies", "mark", {
          anchor: "start",
          strength,
        }),
      );
    }
  }

  const spot = unit(s.params.spot);
  if (spot > 0.01 && s.comparesIds) {
    for (const i of s.missing) {
      const pilot = s.db.pilots[i];
      if (pilot !== undefined) {
        // At the near end of the line.
        const end = placeOf(s.pose, [
          (s.pilotAt[i] ?? i) + 0.5,
          0.15,
          pilot.id * HEIGHT_PER_ID * returnRise(s),
        ]);
        labels.push(
          label(`line.${pilot.id}`, shifted(end, 1.6, 0), String(pilot.id), "pilot", "mark", {
            anchor: "start",
            strength: spot * s.tilt,
          }),
        );
      }
    }
  }
  return labels;
}

/** The result table. Each kept cell sends its values to the right, and they make one row. */
function resultLabels(s: Setup): Label[] {
  const progress = unit(s.params.result);
  if (progress <= 0 || s.large) {
    return [];
  }
  const labels: Label[] = [];
  const dim = 1 - unit(unit(s.params.dim) * 2);
  // The size of a hidden table can be the answer to an open question, also for a screen reader.
  if (dim <= 0) {
    return [];
  }
  const { result, sources } = s.algebra;
  const far = placeOf(s.pose, [0, s.rows, 0]);
  const toneOf = (name: string): Tone => (PILOT_SIDE.has(name) ? "pilot" : "flies");

  result.attributes.forEach((name) => {
    labels.push(
      label(
        `result.${name}`,
        [RESULT_COLUMNS[name] ?? 0, far[1] - NAMES_ABOVE],
        name,
        toneOf(name),
        "name",
        {
          strength: unit(progress * 5) * dim,
        },
      ),
    );
  });
  // The rows go to the table in the order of their rows in the grid, the nearest first.
  const byRow = sources
    .map((source, index) => ({ source, index }))
    .sort((a, b) => (s.flightAt[a.source[1]] ?? 0) - (s.flightAt[b.source[1]] ?? 0));
  byRow.forEach(({ source: [i, j], index }, turn) => {
    const tuple = result.tuples[index];
    const moved = smooth(staggered(progress, turn, byRow.length, 2.2));
    const from = placeOf(s.pose, [(s.pilotAt[i] ?? i) + 0.5, (s.flightAt[j] ?? j) + 0.5, 0]);
    result.attributes.forEach((name, k) => {
      const column = RESULT_COLUMNS[name] ?? 0;
      // The values start as a short row at the cell, so that they do not lie on each other.
      const start = shifted(from, (column - (RESULT_COLUMNS["pilot.id"] ?? 0)) * 0.7, 0);
      labels.push(
        label(
          `result.${i}.${j}.${name}`,
          between(start, [column, from[1]], moved),
          String(tuple?.[k] ?? ""),
          toneOf(name),
          "value",
          { strength: unit(moved * 6) * dim },
        ),
      );
    });
  });
  const near = placeOf(s.pose, [0, 0, 0]);
  labels.push(
    label(
      "result.size",
      [SIDE_MIDDLE, near[1] + STACK_TOP + 0.6],
      `the result: ${result.tuples.length} tuples, ${result.attributes.length} attributes`,
      "muted",
      "note",
      { strength: unit((progress - 0.85) * 8) * dim },
    ),
  );
  return labels;
}

/** The areas that the person can click: each cell, each pilot and each row of flies. */
function clickAreas(s: Setup): Area[] {
  if (s.large) {
    return [];
  }
  const areas: Area[] = [];
  const cells = [...s.cells].sort(
    (a, b) =>
      nearness(s.pose, [a.x + 0.5, a.y + 0.5, 0]) - nearness(s.pose, [b.x + 0.5, b.y + 0.5, 0]),
  );
  for (const cell of cells) {
    // A cell that is not a part of the product yet cannot be clicked.
    if (cell.exists < 1) {
      continue;
    }
    const open = s.pickP === cell.i && s.pickF === cell.j;
    const name = `${cell.pilot.name} with ${cell.flight.code} on ${cell.flight.day}`;
    const set: Partial<Params> =
      s.quiz > 0
        ? { [s.marksKey]: toggleMark(s.marks, cell.i, cell.j) }
        : open
          ? { pickP: -1, pickF: -1 }
          : { pickP: s.pilotSlots[cell.i] ?? -1, pickF: s.flightSlots[cell.j] ?? -1 };
    areas.push({
      key: `cell.${cell.pilot.id}.${cell.flight.code}.${cell.flight.day}`,
      corners: [
        placeOf(s.pose, [cell.x, cell.y, 0]),
        placeOf(s.pose, [cell.x + 1, cell.y, 0]),
        placeOf(s.pose, [cell.x + 1, cell.y + 1, 0]),
        placeOf(s.pose, [cell.x, cell.y + 1, 0]),
      ],
      raised: [...cellPosts(s, cell), ...returnedPosts(s, cell)].map((box) =>
        outlineOf(s.pose, box),
      ),
      label: s.quiz > 0 ? `Mark the cell: ${name}` : `Cell: ${name}`,
      pressed: s.quiz > 0 ? cell.marked : open,
      tabStop: false,
      set,
    });
  }
  s.db.pilots.forEach((pilot, i) => {
    areas.push({
      key: `pilot.${pilot.id}`,
      // The text of a pilot has its middle at its place.
      corners: around(pilotPlaces(s, i), { left: 5, right: 5, up: 2.6, down: 2.6 }),
      raised: [],
      label: `Pilot: ${pilot.name}`,
      pressed: s.pickP === i,
      tabStop: true,
      set: { pickP: s.pickP === i ? -1 : (s.pilotSlots[i] ?? -1) },
    });
  });
  s.db.flights.forEach((flight, j) => {
    areas.push({
      key: `flies.${flight.code}.${flight.day}`,
      // The text of a row of flies ends at its place.
      corners: around(flightPlaces(s, j), { left: 9, right: 1.5, up: 2.6, down: 2.6 }),
      raised: [],
      label: `Flight: ${flight.code} on ${flight.day}`,
      pressed: s.pickF === j,
      tabStop: true,
      set: { pickF: s.pickF === j ? -1 : (s.flightSlots[j] ?? -1) },
    });
  });
  return areas;
}

function countsOf(s: Setup): Counts {
  if (s.large) {
    const cells = LARGE.pilots * LARGE.flights;
    const kept = largeMatches().length;
    const swept = unit(s.params.sift) >= 0.5;
    return {
      pilots: LARGE.pilots,
      flights: LARGE.flights,
      cells,
      shown: Math.round(unit(s.params.fill) * cells),
      kept,
      remaining: swept ? kept : cells,
      fullColumns: 0,
      fullRows: 0,
      keptColumns: LARGE.pilots,
      keptRows: LARGE.flights,
      resultTuples: kept,
      resultAttributes: s.algebra.result.attributes.length,
      idMatches: kept,
    };
  }
  const { kept } = s.algebra;
  const cells = s.columns * s.rows;
  const column = (i: number): boolean[] => s.db.flights.map((_, j) => kept[i]?.[j] === true);
  const row = (j: number): boolean[] => s.db.pilots.map((_, i) => kept[i]?.[j] === true);
  const columns = s.db.pilots.map((_, i) => column(i));
  const rows = s.db.flights.map((_, j) => row(j));
  const removed = s.cells.filter((cell) => cell.miss >= 0.5).length;
  return {
    pilots: s.columns,
    flights: s.rows,
    cells,
    shown: s.cells.filter((cell) => cell.exists >= 1).length,
    kept: s.cells.filter((cell) => cell.passes).length,
    remaining: cells - removed,
    fullColumns: columns.filter((cellsOf) => cellsOf.every(Boolean)).length,
    fullRows: rows.filter((cellsOf) => cellsOf.every(Boolean)).length,
    keptColumns: columns.filter((cellsOf) => cellsOf.some(Boolean)).length,
    keptRows: rows.filter((cellsOf) => cellsOf.some(Boolean)).length,
    resultTuples: s.algebra.result.tuples.length,
    resultAttributes: s.algebra.result.attributes.length,
    idMatches: s.cells.filter((cell) => cell.pilot.id === cell.flight.id).length,
  };
}

/** The answer of the person to the question in the picture: the typed number, or the count of marked cells. */
function guessOf(s: Setup): number | null {
  if (s.asked === 0) {
    return null;
  }
  const typed = finite(s.asked === 2 ? s.params.guess7 : s.params.guess4, -1);
  if (typed >= 0) {
    return Math.round(typed);
  }
  const marked = s.cells.filter((cell) => cell.marked).length;
  return marked > 0 ? marked : null;
}

function pickedOf(s: Setup): Model["picked"] {
  return { pilot: s.db.pilots[s.pickP] ?? null, flight: s.db.flights[s.pickF] ?? null };
}

export function model(params: Params): Model {
  const s = setup(params);
  const counts = countsOf(s);
  const guess = guessOf(s);
  return {
    camera: s.pose,
    turn: {
      yaw: clamp(finite(params.yaw, 0), YAW_RANGE[0], YAW_RANGE[1]),
      pitch: clamp(finite(params.pitch, 90), PITCH_RANGE[0], PITCH_RANGE[1]),
    },
    boxes: s.large ? largeBoxes(s) : gridBoxes(s),
    labels: [
      ...axisLabels(s),
      ...sideLabels(s, counts, guess),
      ...postLabels(s),
      ...resultLabels(s),
    ],
    areas: clickAreas(s),
    counts,
    recipe: s.recipe,
    form: isOn(params.form) ? 1 : 0,
    projection:
      (["all", "without-flies-id", "pilot-only"] as const)[whole(params.projection, 0, 2)] ?? "all",
    idsAgree: s.cells.every((cell) => !cell.passes || cell.pilot.id === cell.flight.id),
    large: s.large,
    picked: pickedOf(s),
    missing: s.missing.map((i) => s.db.pilots[i]?.name ?? ""),
    guess,
  };
}
