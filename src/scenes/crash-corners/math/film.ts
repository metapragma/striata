/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment
 * of rest. The timeline goes from shot to shot.
 */
import { AWAY, type Reach, reachBetween, THERE } from "../../../math/cards";
import { filmOf, forAll, lit } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import {
  DISKS,
  type Disk,
  disksAfter,
  diskWith,
  EDGES,
  edgesThrough,
  MILD,
  WRITES,
  type Write,
} from "./story";

export const NOTES = {
  old: "Block 5 still has the words of a removed file.",
  room: "Block 3 is full. So the line goes to block 5.",
  wait: "They wait in memory, and can go in any order.",
  memory: "The two writes in the memory are lost.",
  other: "Block 5 can have the words of another person.",
  next: "So the next file can take block 5, too.",
  one: "Only the file is written. The other two are not.",
  whole: "Here, each write is there or not there, never half.",
  way: "An order is a way from the first to the last disk.",
  lostLine: "Her new line is lost, but nothing is wrong.",
  taken: "But the map says taken. So block 5 is lost.",
  take: "The next file can take it, and write over it.",
  right: "Right is only the old plan or the new plan.",
  through: "Each order goes through one of these three.",
  mild: "No file is wrong. A check can free it again.",
  after: "But only when the other two are on the disk.",
  log: "Another way: first note all three in a log.",
} as const;

/** At the end, the person stops at a disk. This is what a check of the disk can do there. */
export const CHECKS = {
  none: "Nothing is written yet.",
  file: "And 5 looks free. A check repairs only that.",
  block: "The map says: 5 is free. That is right.",
  "file+block": "A check can repair the map, if it comes in time.",
  map: "A check of all files can free it again.",
  "file+map": "A check finds nothing. The file and the map agree.",
  "block+map": "A check of all files can free it again.",
  "file+block+map": "Nothing is left to do.",
} as const satisfies Readonly<Record<string, string>>;

export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

const DISK_IDS = DISKS.map(({ id }) => id);
const EDGE_KEYS = EDGES.map(({ key }) => key);
/** The tiles of the large disk. `full` is block 3. */
const TILES = ["file", "full", "block", "map"] as const;
type TileId = (typeof TILES)[number];
type Lights<Key extends string> = Readonly<Record<Key, number>>;

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** 1: block 5 and the map are there. */
  readonly second: number;
  /** 1: this write waits in the memory. */
  readonly waits: Lights<Write>;
  readonly waitLight: Lights<Write>;
  /** From 0 to 1: the new list of the file goes down to the disk. */
  readonly sent: number;
  /** The line from the file to block 5. */
  readonly toNext: Reach;
  /** 0: the power is off, and the memory is lost. */
  readonly power: number;
  readonly light: Lights<TileId>;
  /** From 0 to 1: the large disk becomes one of the eight small ones. */
  readonly small: number;
  /** 1: the other seven disks are there. */
  readonly others: number;
  readonly edges: Reach;
  readonly edgeLight: Lights<string>;
  /** 1: the lines of the best orders have the color of the answer. */
  readonly best: number;
  readonly diskLight: Lights<string>;
  /** 1: the words below a disk say what is wrong there. */
  readonly says: Lights<string>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: a note about the disk that the person has clicked can show. */
  readonly free: number;
}

const note = (...shown: readonly NoteId[]) => lit(NOTE_IDS, shown);
const disks = (...bright: readonly Disk[]) =>
  lit(
    DISK_IDS,
    bright.map(({ id }) => id),
  );
const edges = (bright: readonly { readonly key: string }[]) =>
  lit(
    EDGE_KEYS,
    bright.map(({ key }) => key),
  );
const tiles = (...bright: readonly TileId[]) => lit(TILES, bright);
const writes = (...bright: readonly Write[]) => lit(WRITES, bright);

const START: Shot = {
  second: 0,
  waits: writes(),
  waitLight: writes(),
  sent: 0,
  toNext: AWAY,
  power: 1,
  light: tiles("file", "full"),
  small: 0,
  others: 0,
  edges: AWAY,
  edgeLight: forAll(EDGE_KEYS, () => 1),
  best: 0,
  diskLight: forAll(DISK_IDS, () => 1),
  says: disks(),
  notes: note(),
  free: 0,
};
const BEFORE: Shot = { ...START, second: 1, light: tiles() };
const READY: Shot = { ...BEFORE, waits: writes(...WRITES), waitLight: writes(...WRITES) };
const SENT: Shot = {
  ...READY,
  sent: 1,
  light: tiles("file"),
  waitLight: writes("block", "map"),
};
const CRASH: Shot = { ...SENT, toNext: THERE, power: 0 };

const SMALL: Shot = { ...CRASH, light: tiles("file"), small: 1 };
const EIGHT: Shot = { ...SMALL, others: 1 };
const LINES: Shot = { ...EIGHT, edges: THERE };

/** Some disks are bright, and the words below all disks up to here stay. */
const look = (bright: readonly Disk[], says: readonly Disk[], more: Partial<Shot> = {}): Shot => ({
  ...LINES,
  edgeLight: edges([]),
  diskLight: disks(...bright),
  says: disks(...says),
  ...more,
});
const FINE = [diskWith(), diskWith("block")];
const LOST = [diskWith("map"), MILD];
const FREE = [diskWith("file", "block")];
const ALL: Shot = { ...LINES, says: disks(...DISKS) };
/** The two orders with the file last. */
const BEST: Shot = {
  ...ALL,
  best: 1,
  diskLight: disks(MILD),
  edgeLight: edges(edgesThrough(MILD)),
};

const FILM = filmOf<Shot>(
  [
    ["plan", START],
    ["free block", { ...BEFORE, light: tiles("block", "map"), notes: note("old") }],
    [
      "new line",
      { ...BEFORE, waits: writes("block"), waitLight: writes("block"), notes: note("room") },
    ],
    ["new list", { ...BEFORE, waits: writes("block", "file"), waitLight: writes("file") }],
    ["new map", { ...READY, waitLight: writes("map") }],
    ["three", { ...READY, notes: note("wait") }],

    ["file down", SENT],
    ["points", { ...SENT, toNext: THERE, light: tiles("file", "block") }],
    ["crash", { ...CRASH, notes: note("memory") }],
    ["reads", { ...CRASH, light: tiles("file", "full", "block"), notes: note("other") }],
    ["map says", { ...CRASH, light: tiles("map"), notes: note("next") }],

    ["one disk", { ...SMALL, notes: note("one") }],
    ["eight", { ...EIGHT, notes: note("whole") }],
    ["lines", { ...LINES, notes: note("way") }],
    ["fine", look(FINE, FINE, { notes: note("lostLine") })],
    ["lost", look(LOST, [...FINE, ...LOST], { notes: note("taken") })],
    ["looks free", look(FREE, [...FINE, ...LOST, ...FREE], { notes: note("take") })],
    ["wrong words", look([diskWith("file"), diskWith("file", "map")], DISKS)],
    ["which", { ...ALL, notes: note("right") }],
    ["last stop", { ...ALL, diskLight: disks(...disksAfter(2)), notes: note("through") }],

    ["best", { ...BEST, notes: note("mild") }],
    ["file last", { ...BEST, notes: note("after") }],
    ["log", { ...BEST, notes: note("log") }],

    ["try", { ...ALL, free: 1 }],
  ],
  (a, b, k) => ({
    ...mixAll(a, b, k),
    toNext: reachBetween(a.toNext, b.toNext, k),
    edges: reachBetween(a.edges, b.edges, k),
    free: Math.floor(a.free + (b.free - a.free) * k),
  }),
);

export const { numberOf: shotOf, at: shotAt, names: SHOTS } = FILM;

/** The picture after the person has clicked a disk: it is bright, with all orders that go through it. */
export const shotAtStop = (shot: Shot, stop: Disk): Shot => ({
  ...shot,
  diskLight: disks(stop),
  edgeLight: edges(edgesThrough(stop)),
});
