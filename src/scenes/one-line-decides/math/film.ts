/**
 * The shots of the scene, in order. A shot is the state of the picture at a
 * moment of rest. The timeline goes from shot to shot.
 */
import { filmOf, lit } from "../../../math/film";
import { HALF_PLACE, IN_ORDER, type Log, linesAt, NEVER, PLACES, TOO_EARLY } from "./story";

export const NOTES = {
  disk: "You see only the disk. A crash clears the memory.",
  order: "But each page goes down after its own line.",
  above: "The lines above a crash are on the disk.",
  half: "The repair skips a line that is not whole.",
  /** With new values only in the log, a page could not go down so early. */
  undo: "Its line has the old price, so the repair can take it back.",
  column: "Each thin column is one page.",
  commit: "Only now can Ada hear: your change is safe.",
  press: "Press a page, or the last line.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** One number for each line of the log: the shop, the web, and the last line. */
type Lines = readonly number[];
/** One number for each crash place. */
type Places = readonly number[];

/** The lines that are on the disk at a crash place. */
export const onDisk = (log: Log, place: number): Lines => linesAt(log, place).map(Number);
/** 1 for one crash place, and 0 for the others. */
export const only = (place: number): Places => PLACES.map((one) => (one === place ? 1 : 0));

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** From 0 to 1: a line of the log is on the disk. */
  readonly lines: Lines;
  /** From 0 (quiet) to 1 (bright). `late` and `early` are the pages of the two disks of the question. */
  readonly light: { readonly lines: Lines; readonly late: number; readonly early: number };
  /** From 0 to 1: the disk goes to its side. Then the other disk of the question comes. */
  readonly aside: number;
  readonly other: number;
  /** From 0 to 1: the result of each of the two disks. */
  readonly repair: { readonly late: number; readonly early: number };
  /** From 0 to 1: the lines go to the table with all crash places. Then its pages come. */
  readonly table: number;
  readonly pages: number;
  /** From 0 (quiet) to 1 (bright): the mark of each crash place. */
  readonly marks: Places;
  /** From 0 to 1: the result at each crash place. */
  readonly rows: Places;
  /** From 0 to 1: a line in the color of the result shows where the result changes. */
  readonly edge: number;
  /** The crash place from which each page is on the disk. */
  readonly down: { readonly shop: number; readonly web: number };
  /** From 0 to 1: the last line goes up, before the line of the web. */
  readonly swap: number;
  /** From 0 to 1: only the first half of the last line is on the disk. */
  readonly torn: number;
  /** From 0 to 1: a hundred changes in place of two, and their pages go down. */
  readonly many: number;
  readonly spread: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the scene asks the question, and the disks or the crash places can take the answer. */
  readonly asksDisk: number;
  readonly asksPlace: number;
  /** From 0 to 1: the disk or the crash place that the person selected shows. */
  readonly chosen: number;
  /** 1: the person can press the pages and the last line. */
  readonly free: number;
}

const note = (...ids: readonly NoteId[]): Shot["notes"] => lit(NOTE_IDS, ids);

const NONE: Lines = [0, 0, 0];
const ALL: Lines = [1, 1, 1];
/** The last line is the reason for all, so it is bright alone. */
const LAST: Lines = [0, 0, 1];
const NOWHERE: Places = PLACES.map(() => 0);
const EVERYWHERE: Places = PLACES.map(() => 1);
/** No page goes down before a crash. */
const WAITING = { shop: NEVER, web: NEVER } as const;

const START: Shot = {
  lines: NONE,
  light: { lines: ALL, late: 1, early: 1 },
  aside: 0,
  other: 0,
  repair: { late: 0, early: 0 },
  table: 0,
  pages: 0,
  marks: NOWHERE,
  rows: NOWHERE,
  edge: 0,
  down: WAITING,
  swap: 0,
  torn: 0,
  many: 0,
  spread: 0,
  notes: note(),
  asksDisk: 0,
  asksPlace: 0,
  chosen: 0,
  free: 0,
};

/** The light of the question: both disks, with all of their parts. */
export const BOTH_DISKS: Shot["light"] = START.light;
/** The light of one of the two disks. In the late one, the last line is the reason. */
export const ONE_DISK = {
  early: { lines: NONE, late: 0, early: 1 },
  late: { lines: LAST, late: 1, early: 0 },
} as const satisfies Record<"early" | "late", Shot["light"]>;

const LOGGED: Shot = { ...START, lines: ALL };
const TWO: Shot = { ...LOGGED, aside: 1, other: 1 };
const DARK: Shot["light"] = { lines: NONE, late: 0, early: 0 };
const REPAIRED: Shot = { ...TWO, repair: { late: 1, early: 1 } };

const TABLE: Shot = { ...REPAIRED, table: 1, pages: 1 };
/** A crash at one place, with the results from this place on. In the table, a line is quiet if it is not on the disk at the crash. */
const crashAt = (place: number): Shot => ({
  ...TABLE,
  marks: only(place),
  rows: PLACES.map((one) => (one >= place ? 1 : 0)),
  light: { ...TABLE.light, lines: onDisk(IN_ORDER, place) },
});

/** The full table, and the edge of its result. */
const FULL: Shot = { ...TABLE, rows: EVERYWHERE, edge: 1 };
const HUNDRED: Shot = { ...FULL, many: 1 };
/** Both pages go down before the last line. */
const DOWN = { shop: 1, web: 2 } as const;
/** The order that is wrong: the last line is above the line of the web. */
const EARLY: Shot = { ...TABLE, swap: 1 };
/** The crash after which the wrong order gives one new price and one old price. */
const HALF: Shot = {
  ...EARLY,
  rows: EVERYWHERE,
  marks: only(HALF_PLACE),
  light: { ...EARLY.light, lines: onDisk(TOO_EARLY, HALF_PLACE) },
};

const LOG_ONLY: Shot["light"] = { lines: ALL, late: 0, early: 0 };

const FILM: readonly (readonly [string, Shot])[] = [
  ["price", { ...START, notes: note("disk") }],
  ["shop line", { ...START, lines: [1, 0, 0], light: LOG_ONLY }],
  ["web line", { ...START, lines: [1, 1, 0], light: LOG_ONLY }],
  ["last line", { ...LOGGED, light: { ...LOG_ONLY, lines: LAST } }],
  ["any time", { ...LOGGED, light: { ...DARK, late: 1 }, notes: note("order") }],

  // For a moment, all is dark. Then the disk is there again.
  ["power", { ...LOGGED, light: DARK }],
  ["left", LOGGED],
  ["aside", { ...LOGGED, aside: 1 }],
  ["other disk", { ...TWO, light: ONE_DISK.early }],
  ["which disk", { ...TWO, asksDisk: 1 }],
  ["your disk", { ...TWO, light: ONE_DISK.late, chosen: 1 }],
  ["this disk", { ...TWO, light: ONE_DISK.late }],
  [
    "all counts",
    { ...TWO, light: { ...ONE_DISK.late, lines: ALL }, repair: { late: 1, early: 0 } },
  ],
  ["all back", { ...REPAIRED, light: ONE_DISK.early }],
  ["decides", { ...REPAIRED, light: { ...DARK, lines: LAST } }],

  ["table", { ...TABLE, pages: 0 }],
  ["rows", { ...TABLE, notes: note("above") }],
  ["after", crashAt(3)],
  ["before", crashAt(2)],
  ["earlier", crashAt(1)],
  ["earliest", crashAt(0)],
  ["edge", FULL],
  ["half", { ...FULL, torn: 1, edge: 0, marks: only(3), notes: note("half") }],
  ["whole", FULL],
  ["shop early", { ...FULL, down: { ...DOWN, web: NEVER }, notes: note("undo") }],
  ["web early", { ...FULL, down: DOWN, notes: note("undo") }],

  // The two pages stay as they are until the other pages lie over them. Then their rows leave.
  ["hundred", { ...HUNDRED, down: DOWN }],
  ["spread", { ...HUNDRED, spread: 1, rows: NOWHERE, notes: note("column") }],
  ["back", { ...TABLE, spread: 1, light: { ...TABLE.light, lines: LAST } }],

  // The results show only after the answer.
  ["too early", EARLY],
  ["which place", { ...EARLY, asksPlace: 1 }],
  ["your place", { ...EARLY, light: HALF.light, chosen: 1 }],
  ["half place", HALF],
  // The row without its line is no crash of this log, so it has no result.
  ["missing", { ...HALF, lines: [1, 0, 1], rows: PLACES.map((place) => (place < 3 ? 1 : 0)) }],
  ["line comes", { ...HALF, marks: NOWHERE, light: TABLE.light }],
  ["at the end", FULL],
  ["name", { ...FULL, light: { ...FULL.light, lines: LAST }, notes: note("commit") }],

  ["try", { ...FULL, notes: note("press"), free: 1 }],
];

export const film = filmOf(FILM);
