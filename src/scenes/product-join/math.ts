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
  FLIGHT_SLOTS,
  type Flight,
  FRI,
  LARGE,
  largeIds,
  matchingPairs,
  OSLO,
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
  /** 1: the condition has the part pilot.id = flies.id. */
  readonly idMatch: number;
  /** 1: the condition has the part base = "Oslo". */
  readonly baseOslo: number;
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
  /** The look of the picture, until one look is chosen: 0, 1, 2 or 3. */
  readonly look: number;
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
}

export type LabelStyle = "value" | "name" | "title" | "count" | "note" | "sign";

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
  readonly look: number;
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
  /**
   * The pilot and the row of flies that are pointed at. `flightName` names the
   * row in words: its code, and also its day if another row has the same code.
   */
  readonly picked: {
    readonly pilot: Pilot | null;
    readonly flight: Flight | null;
    readonly flightName: string;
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
 * picture. Both views have room for one more pilot and one more row of flies.
 */
export const TOP_VIEW = { yaw: 0, pitch: 90, height: 10.2, center: [-39.5, 0] } as const;
export const TILTED_VIEW = { yaw: -22, pitch: 42, height: 9.4, center: [-23.3, 2.5] } as const;
/** Look D shows fewer labels, so its tilted view can be nearer. */
const TILTED_VIEW_LEAN = { height: 8.6, center: [-10, 3] } as const;
/** The look with fewer labels and larger text. */
const LEAN_LOOK = 3;

/** The camera turns about the middle of the grid of the example. */
const GRID_MIDDLE: Vec3 = [2.5, 3, 0];

/** World units of height for one unit of id. The largest id, 60, gives a post of 2.4. */
export const HEIGHT_PER_ID = 0.04;

/** The geometry of a post for each look. */
interface PostStyle {
  /** The width of the post. */
  readonly width: number;
  /** The width of a flat plate on top of the post. 0: no plate. */
  readonly cap: number;
}
const POST_STYLES: readonly PostStyle[] = [
  { width: 0.15, cap: 0 },
  { width: 0.24, cap: 0 },
  { width: 0.04, cap: 0.26 },
  { width: 0.24, cap: 0 },
];
const CAP_HEIGHT = 0.05;

/** Where the two posts of a cell stand in the cell, from its corner. */
const PILOT_POST: readonly [number, number] = [0.34, 0.5];
const FLIES_POST: readonly [number, number] = [0.66, 0.5];

const GAP = 0.05;
const LINE = 0.024;

// Places of text, in hundredths of the picture height.
const LINE_STEP = 4.2;
const STACK_TOP = 3.4;
const FLIES_COLUMNS = [-17.5, -10, -2.5] as const;
/** The title of flies stands this far above the back corner of the grid. Look D has larger text. */
const TITLE_ABOVE = 7.6;
const TITLE_ABOVE_LEAN = 9;
const PILOT_TABLE = { columns: [-46, -35, -23.5, -12], top: -12, step: 4.6 } as const;
const FLIES_TABLE = { columns: [14, 25, 35.5], top: -14.3, step: 4.6 } as const;
const RESULT_COLUMNS: Readonly<Record<string, number>> = {
  "pilot.id": 5,
  name: 16.5,
  base: 27.5,
  hours: 39,
  "flies.id": 52,
  code: 63.5,
  day: 74,
};
/** The left edge of the text at the right side of the picture, in the view from above and in the tilted view. */
const SIDE_LEFT = [-1, 33] as const;
/** The same for look D, where the tilted grid is nearer to the middle. */
const SIDE_LEFT_LEAN = [-1, 47] as const;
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
export function cameraPose(yaw: number, pitch: number, lean = false, wide = 1): OrbitPose {
  const tilt = tiltOf(pitch);
  const tilted = lean ? TILTED_VIEW_LEAN : TILTED_VIEW;
  const turn = clamp(finite(yaw, 0), YAW_RANGE[0], YAW_RANGE[1]) * turnShare(tilt);
  const angles = {
    yaw: turn * DEGREE,
    pitch: clamp(finite(pitch, 90), PITCH_RANGE[0], PITCH_RANGE[1]) * DEGREE,
  };
  // `wide` above 1 shows more around the middle of the grid, which keeps its place.
  const height = mix(TOP_VIEW.height, tilted.height, tilt) * wide;
  // The point in the middle of the picture, so that the middle of the grid is at its place.
  const { right, up } = cameraBasis(angles.yaw, angles.pitch);
  const dx = (-mix(TOP_VIEW.center[0], tilted.center[0], tilt) * height) / 100;
  const dy = (mix(TOP_VIEW.center[1], tilted.center[1], tilt) * height) / 100;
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
const TEXT_CEILING = -47.6;
const TEXT_FLOOR = 47.6;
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
  /** The height of the tallest post, in world units. */
  readonly posts: number;
}

/**
 * The pose of the camera for a grid of a size, so that the text under the
 * grid, the title above it and the posts are in the picture. The views of the
 * steps have room for the example, so they are the poses of `cameraPose`. A
 * large turn or a large grid needs more: then the picture shows more, and
 * moves up or down.
 */
export function fittedPose(
  yaw: number,
  pitch: number,
  lean: boolean,
  columns: number,
  rows: number,
  room: Room,
): OrbitPose {
  const plain = cameraPose(yaw, pitch, lean);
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
  const pose = wide === 1 ? plain : cameraPose(yaw, pitch, lean, wide);
  const seen = (value: number): number => middle + (value - middle) / wide;
  const low = seen(front) + room.below;
  const high = Math.min(seen(back) - room.above, seen(tops) - POST_ROOM);
  const up = low > TEXT_FLOOR ? low - TEXT_FLOOR : high < TEXT_CEILING ? high - TEXT_CEILING : 0;
  if (up === 0) {
    return pose;
  }
  // The picture goes up when the point in its middle goes down.
  const basis = cameraBasis(pose.yaw, pose.pitch);
  const shift = (up * pose.height) / 100;
  return {
    ...pose,
    target: [
      pose.target[0] - basis.up[0] * shift,
      pose.target[1] - basis.up[1] * shift,
      pose.target[2] - basis.up[2] * shift,
    ],
  };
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
  readonly style: PostStyle;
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
  /** True in look D: fewer labels, larger text, stronger focus. */
  readonly lean: boolean;
  /** From 0 to 1 for each attribute of pilot and of flies: how much of its text shows. */
  readonly shownPilot: readonly number[];
  readonly shownFlies: readonly number[];
  /** From 0 to 1 for each attribute: how much room its text takes. A hidden text gives its room to the others. */
  readonly roomPilot: readonly number[];
  readonly roomFlies: readonly number[];
  /** The distance between two values of one pilot, and between two values of one row of flies. */
  readonly stackStep: number;
  readonly fliesStep: number;
}

/**
 * How much of each attribute shows. Look D shows all attributes while no
 * comparison is in the picture. With a comparison, it shows only the name of
 * each tuple and the attributes that the comparison reads.
 */
function shownAttributes(
  recipe: Recipe & { readonly parts: number },
  focus: number,
): { pilot: number[]; flies: number[]; pilotRoom: number[]; fliesRoom: number[] } {
  // Without a condition, the heights show the two id values.
  const ids = recipe.parts === 0 || recipe.idMatch;
  const pilot = [ids, true, recipe.baseOslo, false];
  const flies = [ids, true, recipe.dayFri];
  // First the text fades out at its place. Then the other texts move into its room.
  // So no two texts lie on each other on the way.
  const amount = (read: boolean): number => (read ? 1 : 1 - smooth(unit(focus * 2)));
  const room = (read: boolean): number => (read ? 1 : 1 - smooth(unit(focus * 2 - 1)));
  return {
    pilot: pilot.map(amount),
    flies: flies.map(amount),
    pilotRoom: pilot.map(room),
    fliesRoom: flies.map(room),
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
      cells.push({
        i,
        j,
        x: pilotAt[i] ?? i,
        y: flightAt[j] ?? j,
        pilot,
        flight,
        exists: unit(fill * columns * rows - (i * rows + j)),
        passes,
        hit: passes ? swept : 0,
        miss: passes ? 0 : swept,
        rise: smooth(staggered(posts, j, rows, 2.5)),
        picked: (pickP === i || pickP < 0) && (pickF === j || pickF < 0) && pickP + pickF > -2,
        marked: hasMark(marks, i, j),
      });
    });
  });

  const lean = !large && whole(params.look, 0, POST_STYLES.length - 1) === LEAN_LOOK;
  // A comparison is in the picture when the grid is tilted or when the test has run.
  const focus = lean ? smooth(Math.max(tiltOf(params.pitch), sift)) : 0;
  const shown = shownAttributes(recipe, focus);

  const stackStep = lean ? 4.9 : LINE_STEP;
  // The tallest post that this data can have. The large example has no posts.
  const tallest =
    heights.kind === "none" || large
      ? 0
      : HEIGHT_PER_ID * Math.max(...db.pilots.map((pilot) => pilot.id));
  // The last line of the text of a pilot, below the front edge of the grid.
  const stackDepth =
    STACK_TOP + shown.pilotRoom.slice(0, -1).reduce((sum, part) => sum + part, 0) * stackStep;

  return {
    params,
    pose: fittedPose(
      params.yaw,
      params.pitch,
      lean,
      large ? LARGE_AREA.width : columns,
      large ? LARGE_AREA.depth : rows,
      {
        below: stackDepth,
        above: lean ? TITLE_ABOVE_LEAN : TITLE_ABOVE,
        posts: tallest,
      },
    ),
    tilt: tiltOf(params.pitch),
    style: POST_STYLES[whole(params.look, 0, POST_STYLES.length - 1)] ?? { width: 0.15, cap: 0 },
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
    lean,
    shownPilot: shown.pilot,
    shownFlies: shown.flies,
    roomPilot: shown.pilotRoom,
    roomFlies: shown.fliesRoom,
    stackStep,
    fliesStep: lean ? 9.6 : 7.5,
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
    ...box,
  });
  const up = (x: number): Box => ({
    center: [x, (y0 + y1) / 2, z],
    size: [width, y1 - y0 - width, 0.01],
    ...box,
  });
  return [along(y0), along(y1), up(x0), up(x1)];
}

/** How pale the posts of a cell are that is not in the result. */
const GHOST = 0.45;

/** A post from the ground to a height, with its plate if the look has one. */
function post(s: Setup, x: number, y: number, height: number, tone: Tone, fade: number): Box[] {
  if (height < 0.004) {
    return [];
  }
  const { width, cap } = s.style;
  const boxes: Box[] = [
    {
      center: [x, y, height / 2],
      size: [width, width, height],
      tone,
      fade: cap > 0 ? mix(fade, 1, 0.45) : fade,
    },
  ];
  if (cap > 0) {
    // The plate is the top end of the post. A post that is lower than a plate is all plate.
    const thick = Math.min(CAP_HEIGHT, height);
    boxes.push({
      center: [x, y, height - thick / 2],
      size: [cap, cap, thick],
      tone,
      fade,
    });
  }
  return boxes;
}

/**
 * The posts of a cell that stand now. A cell that fails the test loses them.
 * `pale` is the fade of the posts.
 */
function cellPosts(s: Setup, cell: Cell, pale: number): Box[] {
  if (s.posts <= 0) {
    return [];
  }
  const up = cell.rise * (1 - cell.miss);
  const midY = cell.y + 0.5;
  if (s.heights.kind === "constant") {
    // One post for the attribute that is compared with the constant.
    const value = s.heights.side === "pilot" ? cell.pilot.base : cell.flight.day;
    return post(s, cell.x + 0.5, midY, levelOf(s.heights, value) * up, s.heights.side, pale);
  }
  return [
    ...post(s, cell.x + PILOT_POST[0], midY, cell.pilot.id * HEIGHT_PER_ID * up, "pilot", pale),
    ...post(s, cell.x + FLIES_POST[0], midY, cell.flight.id * HEIGHT_PER_ID * up, "flies", pale),
  ];
}

/** How far the pale posts of the pilots without a row in flies are back. */
function ghostRise(s: Setup): number {
  return s.comparesIds ? unit(s.params.spot) * smooth(s.posts) : 0;
}

/** The pale posts of a cell of a pilot without a row in flies. They come back to show the height that no row of flies has. */
function ghostPosts(s: Setup, cell: Cell): Box[] {
  const up = ghostRise(s);
  if (up <= 0.003 || !s.missing.includes(cell.i)) {
    return [];
  }
  const midY = cell.y + 0.5;
  return [
    ...post(s, cell.x + PILOT_POST[0], midY, cell.pilot.id * HEIGHT_PER_ID * up, "pilot", GHOST),
    ...post(s, cell.x + FLIES_POST[0], midY, cell.flight.id * HEIGHT_PER_ID * up, "flies", GHOST),
  ];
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
  const head = Math.max(s.style.width, s.style.cap);

  for (const cell of s.cells) {
    const rect = [cell.x + GAP, cell.y + GAP, cell.x + 1 - GAP, cell.y + 1 - GAP] as const;
    const midX = cell.x + 0.5;
    const midY = cell.y + 0.5;

    // The floor of the cell: a pilot half and a flies half. The posts take their place when they are up.
    const base = 0.28 * cell.exists * (1 - posts);
    const floor = mix(mix(base, 0.82 * (1 - 0.75 * posts), cell.hit), 0, cell.miss);
    if (floor > 0.003) {
      const half = (1 - 2 * GAP) / 2;
      boxes.push({
        center: [cell.x + GAP + half / 2, midY, -0.01],
        size: [half, 1 - 2 * GAP, 0.02],
        tone: "pilot",
        fade: 1 - floor,
      });
      boxes.push({
        center: [cell.x + 1 - GAP - half / 2, midY, -0.01],
        size: [half, 1 - 2 * GAP, 0.02],
        tone: "flies",
        fade: 1 - floor,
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
            : { tone: "result", fade: 1 - cell.hit, toward: "line" },
        ),
      );
    }

    // The posts. A cell that fails the test loses them.
    if (posts > 0) {
      const aside = s.lean ? 0.86 : 0.7;
      const pale = Math.max(somePick && !cell.picked ? aside : 0, cell.passes ? 0.7 * spot : 0);
      boxes.push(...cellPosts(s, cell, pale));

      // A bar joins two posts that are level.
      const level = s.comparesIds ? cell.hit * cell.rise * (1 - spot) : 0;
      if (heights.kind !== "constant" && level > 0.01 && cell.pilot.id === cell.flight.id) {
        const top = cell.pilot.id * HEIGHT_PER_ID * cell.rise * (1 - cell.miss);
        boxes.push({
          center: [midX, midY, top + 0.035],
          size: [FLIES_POST[0] - PILOT_POST[0] + head + 0.16, Math.min(head, 0.12), 0.07],
          tone: "test",
          fade: 1 - level,
        });
      }
    }
    boxes.push(...ghostPosts(s, cell));

    // The mark of the person on a cell that the person expects in the result.
    if (cell.marked) {
      boxes.push(
        ...frame([midX - 0.17, midY - 0.17, midX + 0.17, midY + 0.17], 0.03, 0.05, {
          tone: "text",
          fade: 0.25,
        }),
      );
    }
  }

  // The constant of the comparison: lines at its height. A post that ends on a line passes.
  if (posts > 0.003 && heights.kind === "constant") {
    const z = levelOf(heights, heights.constant) * smooth(posts);
    const line = { tone: "test", fade: 0.15 } as const;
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

  // The pilots without a row in flies: their pale posts come back, and a line shows the height that no row of flies has.
  if (spot > 0.003 && s.comparesIds) {
    for (const i of s.missing) {
      const pilot = s.db.pilots[i];
      const x = s.pilotAt[i];
      if (pilot === undefined || x === undefined) {
        continue;
      }
      // The line is as high as the pale posts of this pilot.
      const height = pilot.id * HEIGHT_PER_ID * ghostRise(s);
      boxes.push({
        center: [x + 0.5, mix(0.15, s.rows / 2, spot), height],
        size: [0.05, (s.rows - 0.3) * spot, 0.05],
        tone: "test",
        fade: 0,
      });
    }
  }

  // The pilot, the row or the cell that is pointed at.
  // The frame comes with the grid. Before that, the bold text in the table shows the tuple.
  const gridIn = smooth(unit(s.params.axes));
  if (somePick && gridIn > 0) {
    const x0 = s.pickP < 0 ? 0 : (s.pilotAt[s.pickP] ?? 0);
    const x1 = s.pickP < 0 ? s.columns : x0 + 1;
    const y0 = s.pickF < 0 ? 0 : (s.flightAt[s.pickF] ?? 0);
    const y1 = s.pickF < 0 ? s.rows : y0 + 1;
    boxes.push(...frame([x0, y0, x1, y1], 0.02, 0.05, { tone: "text", fade: mix(1, 0.3, gridIn) }));
  }
  return boxes;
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

/** The line of the attribute k in the stack of a pilot. A hidden attribute takes no line. */
function pilotRow(s: Setup, k: number): number {
  return s.roomPilot.slice(0, k).reduce((sum, room) => sum + room, 0);
}

/** Where the text of the attribute k of flies ends, from the left edge of the grid. A hidden attribute takes no room. */
function fliesColumn(s: Setup, k: number): number {
  const after = s.roomFlies.slice(k + 1).reduce((sum, room) => sum + room, 0);
  return (FLIES_COLUMNS[2] ?? 0) - after * s.fliesStep;
}

/** The places of the values of pilot i: in the table pilot at first, then in a stack under its column. */
function pilotPlaces(s: Setup, i: number): Place[] {
  // The tuples of pilot go to their axis in the first half of the move.
  const moved = smooth(staggered(unit(unit(s.params.axes) * 2), i, s.columns, 2.5));
  const anchor = placeOf(s.pose, [(s.pilotAt[i] ?? i) + 0.5, 0, 0]);
  return PILOT_TABLE.columns.map((column, k) =>
    between(
      [column, PILOT_TABLE.top + i * PILOT_TABLE.step],
      shifted(anchor, 0, STACK_TOP + pilotRow(s, k) * s.stackStep),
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
  const spot = unit(s.params.spot);
  // The large example has its own area, and only the ids.
  const width = s.large ? LARGE_AREA.width : s.columns;
  const depth = s.large ? LARGE_AREA.depth : s.rows;
  const corner = placeOf(s.pose, [0, 0, 0]);
  const far = placeOf(s.pose, [0, depth, 0]);
  const front = placeOf(s.pose, [width / 2, 0, 0]);
  const pilotNames = s.large ? (["id"] as const) : (["id", "name", "base", "hours"] as const);
  const fliesNames = s.large ? (["id"] as const) : (["id", "code", "day"] as const);
  // The tuples of pilot go to their axis first, then the tuples of flies.
  const pilotAxes = unit(axes * 2);
  const fliesAxes = unit(axes * 2 - 1);
  const pilotWhole = smooth(pilotAxes);
  const fliesWhole = smooth(fliesAxes);

  // The names of the relations and of their attributes.
  labels.push(
    label(
      "pilot",
      between(
        [PILOT_TABLE.columns[3] + 2.5, PILOT_TABLE.top - 10.5],
        shifted(corner, s.lean ? -13 : -10.5, STACK_TOP + (pilotRow(s, 4) - 1) * 0.5 * s.stackStep),
        pilotWhole,
      ),
      "pilot",
      "pilot",
      "title",
      { anchor: "end" },
    ),
    label(
      "flies",
      between(
        [FLIES_TABLE.columns[2], FLIES_TABLE.top - 10.5],
        shifted(far, -2.5, s.lean ? -TITLE_ABOVE_LEAN : -TITLE_ABOVE),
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
          [PILOT_TABLE.columns[k] ?? 0, PILOT_TABLE.top - 5.2],
          shifted(corner, s.lean ? -7 : -5.6, STACK_TOP + pilotRow(s, k) * s.stackStep),
          pilotWhole,
        ),
        name,
        "pilot",
        "name",
        { strength: s.shownPilot[k] ?? 1 },
      ),
    );
  });
  fliesNames.forEach((name, k) => {
    labels.push(
      label(
        `flies.${name}`,
        between(
          [FLIES_TABLE.columns[k] ?? 0, FLIES_TABLE.top - 5.2],
          shifted(far, fliesColumn(s, k), s.lean ? -4 : -3.4),
          fliesWhole,
        ),
        name,
        "flies",
        "name",
        { anchor: "end", strength: s.shownFlies[k] ?? 1 },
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
        shifted(placeOf(s.pose, [0, depth / 2, 0]), -2.5, 0),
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
    const strength = s.missing.includes(i) && s.comparesIds ? 1 - 0.55 * spot : 1;
    [pilot.id, pilot.name, pilot.base, pilot.hours].forEach((value, k) => {
      labels.push(
        label(`pilot.${pilot.id}.${k}`, at[k] ?? [0, 0], String(value), "pilot", "value", {
          strength: strength * (s.shownPilot[k] ?? 1),
          strong: s.pickP === i,
        }),
      );
    });
  });
  s.db.flights.forEach((flight, j) => {
    const at = flightPlaces(s, j);
    [flight.id, flight.code, flight.day].forEach((value, k) => {
      labels.push(
        label(
          `flies.${flight.code}.${flight.day}.${k}`,
          at[k] ?? [0, 0],
          String(value),
          "flies",
          "value",
          { anchor: "end", strength: s.shownFlies[k] ?? 1, strong: s.pickF === j },
        ),
      );
    });
  });
  return labels;
}

/** The text at the right side of the picture: the count, the cell that is pointed at, and the key of the posts. */
function sideLabels(s: Setup, counts: Counts, guess: number | null): Label[] {
  const labels: Label[] = [];
  const sides = s.lean ? SIDE_LEFT_LEAN : SIDE_LEFT;
  const left = mix(sides[0], sides[1], s.tilt);
  const { posts, heights } = s;
  // The result table takes the place of this text, but not while the table is hidden.
  const tableIn = unit(s.params.result * 8) * (1 - unit(s.params.dim));

  // The count of tuples.
  if (counts.shown > 0 && tableIn < 1) {
    const text =
      s.recipe.parts === 0 || unit(s.params.sift) === 0 || s.quiz > 0
        ? `${grouped(counts.shown)} tuples`
        : `${grouped(counts.cells)} → ${grouped(counts.remaining)} tuples`;
    labels.push(
      label("count", [left, -41], text, "text", "count", {
        anchor: "start",
        strength: 1 - tableIn,
      }),
    );
    // The answer is about the small example.
    if (guess !== null && !s.large) {
      labels.push(
        label("guess", [left, -35.6], `your answer: ${grouped(guess)}`, "muted", "note", {
          anchor: "start",
          strength: 1 - tableIn,
        }),
      );
    }
  }

  if (s.large) {
    labels.push(
      label("large.note", [left, -30], "The large example has only ids.", "muted", "note", {
        anchor: "start",
      }),
      label(
        "large.condition",
        [left, -25.6],
        "The condition is pilot.id = flies.id.",
        "muted",
        "note",
        { anchor: "start" },
      ),
    );
  }

  // The cell that is pointed at, with its 7 values.
  const pilot = s.db.pilots[s.pickP];
  const flight = s.db.flights[s.pickF];
  const pointed = s.cells.find((cell) => cell.i === s.pickP && cell.j === s.pickF);
  if (pilot !== undefined && flight !== undefined && pointed?.exists === 1 && tableIn < 1) {
    const strength = 1 - tableIn;
    const top = -24;
    const names = s.algebra.product.attributes;
    const values = [
      pilot.id,
      pilot.name,
      pilot.base,
      pilot.hours,
      flight.id,
      flight.code,
      flight.day,
    ];
    labels.push(
      label("card", [left, top - 5.4], `one cell: ${values.length} values`, "muted", "note", {
        anchor: "start",
        strength,
      }),
    );
    values.forEach((value, k) => {
      const tone: Tone = k < 4 ? "pilot" : "flies";
      const y = top + k * s.stackStep + (k < 4 ? 0 : 1.2);
      labels.push(
        label(`card.name.${k}`, [left + 13.5, y], names[k] ?? "", tone, "name", {
          anchor: "end",
          strength,
        }),
        label(`card.value.${k}`, [left + 15.5, y], String(value), tone, "value", {
          anchor: "start",
          strength,
        }),
      );
    });
    if (posts > 0.5) {
      const y = top + 7 * s.stackStep + 4.6;
      const cell = s.cells.find((candidate) => candidate.i === s.pickP && candidate.j === s.pickF);
      const shown = strength * unit((cell?.rise ?? 0) * 2);
      // The comparison that the heights show, for this cell.
      const compared =
        heights.kind === "constant"
          ? ({
              left: heights.side === "pilot" ? pilot.base : flight.day,
              leftTone: heights.side,
              right: `“${heights.constant}”`,
              rightTone: "test",
            } as const)
          : ({
              left: String(pilot.id),
              leftTone: "pilot",
              right: String(flight.id),
              rightTone: "flies",
            } as const);
      const equal =
        heights.kind === "constant" ? compared.left === heights.constant : pilot.id === flight.id;
      labels.push(
        label("card.pilot", [left + 11.5, y], compared.left, compared.leftTone, "count", {
          anchor: "end",
          strength: shown,
        }),
        label("card.sign", [left + 15.5, y], equal ? "=" : "≠", "test", "sign", {
          strength: shown,
        }),
        label("card.flies", [left + 19.5, y], compared.right, compared.rightTone, "count", {
          anchor: "start",
          strength: shown,
        }),
      );
    }
  }

  // What the heights mean.
  const key = posts * s.tilt * (1 - tableIn);
  if (key > 0.01 && heights.kind === "ids") {
    labels.push(
      label("key.pilot", [left, 37], "height = pilot.id", "pilot", "note", {
        anchor: "start",
        strength: key,
      }),
      label("key.flies", [left, 41.4], "height = flies.id", "flies", "note", {
        anchor: "start",
        strength: key,
      }),
    );
  }
  if (key > 0.01 && heights.kind === "constant") {
    labels.push(
      label("key.value", [left, 37], `height = ${heights.attribute}`, heights.side, "note", {
        anchor: "start",
        strength: key,
      }),
      label("key.level", [left, 41.4], `lines = “${heights.constant}”`, "test", "note", {
        anchor: "start",
        strength: key,
      }),
    );
  }
  // The person wants posts, but the condition has more than one comparison.
  // The note is there in each view: from above, too, the control then changes nothing.
  const wanted = s.large ? 0 : unit(s.params.posts) * (1 - tableIn);
  if (wanted > 0.01 && heights.kind === "none") {
    labels.push(
      label("key.none", [left, 37], "The height can show", "muted", "note", {
        anchor: "start",
        strength: wanted,
      }),
      label("key.none.2", [left, 41.4], "one comparison only.", "muted", "note", {
        anchor: "start",
        strength: wanted,
      }),
    );
  }
  return labels;
}

/** The numbers at the tops of posts: for the cell that is pointed at, and for a pilot without a row in flies. */
function postLabels(s: Setup): Label[] {
  // The large example has no posts.
  if (s.large) {
    return [];
  }
  const labels: Label[] = [];
  const { posts, heights } = s;
  const spot = unit(s.params.spot);
  // The constant of the comparison, at the height of its lines.
  if (posts > 0.01 && heights.kind === "constant") {
    const z = levelOf(heights, heights.constant) * smooth(posts);
    labels.push(
      label(
        "level",
        shifted(placeOf(s.pose, [s.columns, 0, z]), 1.5, 0),
        `“${heights.constant}”`,
        "test",
        "value",
        { anchor: "start", strength: posts * s.tilt, strong: true },
      ),
    );
  }
  if (posts > 0.01 && s.pickP >= 0 && s.pickF >= 0 && heights.kind === "constant") {
    const cell = s.cells.find((candidate) => candidate.i === s.pickP && candidate.j === s.pickF);
    if (cell !== undefined) {
      const up = cell.rise * (1 - cell.miss);
      const value = heights.side === "pilot" ? cell.pilot.base : cell.flight.day;
      const top = placeOf(s.pose, [cell.x + 0.5, cell.y + 0.5, levelOf(heights, value) * up]);
      labels.push(
        label("top.value", shifted(top, 0, -2.4), value, heights.side, "value", {
          strength: unit(up * 3) * s.tilt,
          strong: true,
        }),
      );
    }
  }
  if (posts > 0.01 && s.pickP >= 0 && s.pickF >= 0 && heights.kind === "ids") {
    const cell = s.cells.find((candidate) => candidate.i === s.pickP && candidate.j === s.pickF);
    if (cell !== undefined) {
      const up = cell.rise * (1 - cell.miss);
      const y = cell.y + 0.5;
      const pilotTop = placeOf(s.pose, [
        cell.x + PILOT_POST[0],
        y,
        cell.pilot.id * HEIGHT_PER_ID * up,
      ]);
      const fliesTop = placeOf(s.pose, [
        cell.x + FLIES_POST[0],
        y,
        cell.flight.id * HEIGHT_PER_ID * up,
      ]);
      const strength = unit(up * 3) * s.tilt;
      labels.push(
        label("top.pilot", shifted(pilotTop, -0.6, -2.4), String(cell.pilot.id), "pilot", "value", {
          anchor: "end",
          strength,
          strong: true,
        }),
        label("top.flies", shifted(fliesTop, 0.6, -2.4), String(cell.flight.id), "flies", "value", {
          anchor: "start",
          strength,
          strong: true,
        }),
      );
    }
  }
  if (spot > 0.01 && s.comparesIds) {
    for (const i of s.missing) {
      const pilot = s.db.pilots[i];
      if (pilot !== undefined) {
        const end = placeOf(s.pose, [
          (s.pilotAt[i] ?? i) + 0.5,
          s.rows - 0.15,
          pilot.id * HEIGHT_PER_ID * spot * smooth(posts),
        ]);
        labels.push(
          label(`line.${pilot.id}`, shifted(end, 1.2, -1.6), String(pilot.id), "pilot", "value", {
            anchor: "start",
            strength: spot * s.tilt,
            strong: true,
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
  const dim = 1 - unit(s.params.dim);
  const { result, sources } = s.algebra;
  const far = placeOf(s.pose, [0, s.rows, 0]);
  const toneOf = (name: string): Tone => (PILOT_SIDE.has(name) ? "pilot" : "flies");

  result.attributes.forEach((name) => {
    labels.push(
      label(
        `result.${name}`,
        [RESULT_COLUMNS[name] ?? 0, far[1] - 3.4],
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
      [RESULT_COLUMNS["pilot.id"] ?? 0, near[1] + STACK_TOP],
      `the result: ${result.tuples.length} tuples, ${result.attributes.length} attributes`,
      "muted",
      "note",
      { anchor: "start", strength: unit((progress - 0.85) * 8) * dim },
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
      raised: [...cellPosts(s, cell, 0), ...ghostPosts(s, cell)].map((box) =>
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
      corners: around(pilotPlaces(s, i), { left: 4.4, right: 4.4, up: 2.4, down: 2.4 }),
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
      corners: around(flightPlaces(s, j), { left: 4.5, right: 1.5, up: 2.2, down: 2.2 }),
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
  const flight = s.db.flights[s.pickF] ?? null;
  const shared =
    flight !== null && s.db.flights.filter((row) => row.code === flight.code).length > 1;
  return {
    pilot: s.db.pilots[s.pickP] ?? null,
    flight,
    flightName: flight === null ? "" : shared ? `${flight.code} on ${flight.day}` : flight.code,
  };
}

export function model(params: Params): Model {
  const s = setup(params);
  const counts = countsOf(s);
  const guess = guessOf(s);
  return {
    look: whole(params.look, 0, POST_STYLES.length - 1),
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
