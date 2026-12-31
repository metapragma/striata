/** The shots of the scene: which blocks are written, where a line ends, and what is bright. */
import { filmWith, lit, shotsFrom } from "../../../math/film";
import { mixAll, smoother } from "../../../math/motion";
import { CHANGES, type Disk, diskAfter, FILES, type FileName, newestOf, treeOf } from "./disk";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  place: ["The number of a block says", "where it is on the disk."],
  says: ["Block 5 has the numbers 1 and 2 in it.", "A line in the picture is such a number."],
  begins: ["The start is always at the same place.", "The file system begins there."],
  free: ["If a write over block 2 fails, sea can break.", "So the new sea goes to a free place."],
  same: ["Block 5 itself must not change:", "root 7 still points to it."],
  million: ["If each block has room for 1,024 numbers,", "this is true for a million files, too."],
  power: [
    "If the power fails at any moment before the",
    "last write, the old tree is still whole.",
  ],
  only: [
    "Only the start is overwritten. Real systems",
    "can keep two starts, in case this write fails.",
  ],
  look: ["A click on a root shows its tree."],
  full: ["The picture has no room for more changes.", "A click on a root shows its tree."],
  real: [
    "If a system keeps the number 7, it can go",
    "back. Git and the file system WAFL do this.",
  ],
  others: ["The other four blocks are in the new tree,", "so they must stay."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The change of the story. */
export const STORY: FileName = "sea";
const DISK = diskAfter([STORY]);
const [OLD, NEW] = [DISK.roots[0] ?? 0, newestOf(DISK)];
/** The blocks that are in both trees, and those that only the old tree has. */
const [BOTH, ALONE] = [true, false].map((isShared) =>
  treeOf(DISK, OLD).filter((number) => treeOf(DISK, NEW).includes(number) === isShared),
) as [number[], number[]];

/** The numbers that a block can have: those of the disk after the story and all changes of a person. */
const FULL = diskAfter([STORY, ...FILES.slice(0, CHANGES)]);
const NUMBERS = FULL.blocks.map(({ number }) => number);
type ForBlocks = Readonly<Record<number, number>>;
const on = (numbers: readonly number[]): ForBlocks => lit(NUMBERS, numbers);

/** The state of the picture at a moment of rest. All numbers go from 0 to 1. */
export interface Shot {
  /** How well a block of the first tree shows. For a new block: 0 is below the old one, 1 is at its own place. */
  readonly here: ForBlocks;
  /** For the blocks of the start of the scene: how far their lines go down. */
  readonly tied: ForBlocks;
  readonly light: ForBlocks;
  /** 1: the start is there, its line goes down, and it is bright. */
  readonly start: { readonly here: number; readonly tied: number; readonly light: number };
  /** The root that the start names. */
  readonly root: number;
  /** 1: the number of new blocks shows. */
  readonly count: number;
  /** 1: what the disk holds shows, at the same place. */
  readonly sum: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the answers to the question show. */
  readonly ask: number;
  /** 1: a person can click. */
  readonly free: number;
}

const START: Shot = {
  here: on([1, 2, 3, 4]),
  tied: on([]),
  light: on([1, 2, 3, 4]),
  start: { here: 0, tied: 0, light: 0 },
  root: OLD,
  count: 0,
  sum: 0,
  notes: lit(NOTE_IDS, []),
  ask: 0,
  free: 0,
};
/** These parts are there for one shot only. */
const ONCE = { notes: START.notes, ask: 0 };
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const upTo = (last: number) => on(NUMBERS.filter((number) => number <= last));
const bright = (light: number) => ({ start: { here: 1, tied: 1, light } });

/** The picture between two shots. */
export interface Moment {
  readonly shot: Shot;
  /** The roots at the two ends of the way of the start line, and the part of the way. */
  readonly from: number;
  readonly to: number;
  readonly k: number;
}

export const FILM = filmWith<Shot, Moment>(
  shotsFrom<Shot>(START, ONCE, [
    ["begin", note("place")],
    ["folders", { here: upTo(6), tied: upTo(6), light: upTo(6), ...note("says") }],
    ["root", { here: upTo(7), tied: upTo(7), light: on([5, 6, 7]) }],
    ["start", { ...bright(1), light: on([7]), ...note("begins") }],

    ["change", { here: upTo(8), light: on([2, 8]), ...bright(0), ...note("free") }],
    ["ask", { light: on([8]), ask: 1 }],
    ["nobody", {}],
    ["new folder", { here: upTo(9), light: on([1, 8, 9]) }],
    ["old folder", note("same")],
    ["new root", { here: upTo(10), light: on([6, 9, 10]) }],
    ["levels", { light: on([8, 9, 10]), count: 1, ...note("million") }],

    ["still", { light: on(treeOf(DISK, OLD)), ...bright(1), ...note("power") }],
    ["switch", { light: on(treeOf(DISK, NEW)), root: NEW, ...note("only") }],
    ["shared", { light: on(BOTH), ...bright(0), count: 0, sum: 1 }],
    ["old", { light: on(treeOf(DISK, OLD)), ...note("real") }],
    ["alone", { light: on(ALONE), ...note("others") }],

    // The person looks at the new tree first.
    ["try", { light: on(treeOf(DISK, NEW)), ...bright(1), free: 1, ...note("look") }],
  ]),
  (before, after, way) => {
    const k = smoother(way);
    return { shot: mixAll(before, after, k), from: before.root, to: after.root, k };
  },
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** The last step: the disk after the changes of the person, with one bright tree. */
export function tried(disk: Disk, chosen: number, isFull: boolean): Moment {
  const newest = newestOf(disk);
  const shot: Shot = {
    ...FILM.at(shotOf("try")).shot,
    here: on(NUMBERS),
    light: on(treeOf(disk, chosen)),
    ...bright(chosen === newest ? 1 : 0),
    ...note(isFull ? "full" : "look"),
  };
  return { shot, from: newest, to: newest, k: 0 };
}
