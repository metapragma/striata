/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { DEVICES, type Device, timeFor } from "../../../math/disk/time";
import { type Film, filmOf } from "../../../math/film";
import { BLOCKS, twentyOf } from "./file";

/** The bars of the scene. Each of them has its own place in the film. */
export const SLOTS = ["row", "apart", "many", "disk", "ssd", "memory", "own"] as const;
export type SlotId = (typeof SLOTS)[number];

export interface Slot {
  /** The number of its place, from the top: one of two below the disk, or one of three without it. */
  readonly place: number;
  readonly strength: number;
  /**
   * The time that the full width stands for, in milliseconds: its logarithm to the base 10.
   * The bar of the person does not use it: there the width is the time for twenty pieces.
   */
  readonly scale: number;
}

const { disk, ssd, memory } = DEVICES;

/** How many blocks take as long as one jump. */
export const ratioOf = ({ jump, block }: Device): number => Math.round(jump / block);
const RATIO = ratioOf(disk);
/** The blocks of a piece whose reading takes as long as its jump, 9 times as long, and 99 times as long. */
export const LONG = [RATIO, 9 * RATIO, 99 * RATIO] as const;
/** A block has 4 KB. */
const KB = 4;

/** The short texts. In the tall form, each of them can have two lines. */
export const NOTES = {
  slow: ["The film is 1000 times slower than the disk."],
  far: ["Millions of other blocks lie between two pieces."],
  faster: ["The film is now 100 times slower than the disk."],
  arm: [
    "The arm must move, and the disk must turn.",
    `${disk.jump} ms is the average of a fast disk.`,
  ],
  size: [`A block has ${KB} KB, so a piece of ${LONG[0]} blocks has ${KB * LONG[0]} KB.`],
  megabytes: [`A piece now has ${Math.round((KB * LONG[2] * 1024) / 1e6)} MB.`],
  wait: ["Nothing moves in an SSD.", "Here, a jump is only a wait."],
  scale: ["Each bar has its own scale now."],
  together: ["With many requests at once, the waits overlap.", "Each bar has its own scale now."],
  onDisk: [
    `On this disk, a jump costs as much as ${RATIO} blocks.`,
    "On a modern disk, it is hundreds.",
  ],
  onSsd: [
    `On this SSD, a jump costs as much as ${ratioOf(ssd)} blocks.`,
    "With many requests at once, it is much less.",
  ],
  inMemory: [
    "In memory, a jump costs less than a block.",
    "For whole blocks, the place counts little.",
  ],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** 1: the disk and its blocks are there. */
  readonly there: number;
  /** 0: the file is one piece. 1: each block is a piece of its own. */
  readonly spread: number;
  /** The blocks of each of the twenty pieces: the logarithm of their number to the base 10. */
  readonly each: number;
  /** 1: the blocks at the end of each bar, all jumps before them. */
  readonly sorted: number;
  readonly light: { readonly jumps: number; readonly blocks: number };
  readonly slots: Readonly<Record<SlotId, Slot>>;
  /** 1: this total is the answer. */
  readonly answer: number;
  /** 1: the file of the person, with a large number for its time. */
  readonly giant: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const all = <Key extends string>(keys: readonly Key[], shown: readonly Key[]) =>
  Object.fromEntries(keys.map((key) => [key, shown.includes(key) ? 1 : 0])) as Readonly<
    Record<Key, number>
  >;
const note = (...shown: readonly NoteId[]) => all(NOTE_IDS, shown);

const log = (value: number): number => Math.log10(value);

/** The scale at the start: the whole file in one piece fills the width, with a little space after it. */
const FIRST_SCALE = 1.04 * timeFor([BLOCKS], disk);
const APART = timeFor(twentyOf(1), disk);
const longScale = (blocks: number): number => log(timeFor(twentyOf(blocks), disk));
const ONE = [1];

const slot = (place: number, scale: number, strength = 0): Slot => ({ place, scale, strength });
const shows = (own: Slot): Slot => ({ ...own, strength: 1 });

const START: Shot = {
  there: 1,
  spread: 0,
  each: 0,
  sorted: 0,
  light: { jumps: 1, blocks: 1 },
  slots: {
    row: slot(0, log(FIRST_SCALE), 1),
    apart: slot(1, log(FIRST_SCALE)),
    many: slot(1, log(APART)),
    disk: slot(0, log(timeFor(ONE, disk))),
    ssd: slot(1, log(timeFor(ONE, disk))),
    memory: slot(2, log(timeFor(ONE, disk))),
    own: slot(0, log(APART)),
  },
  answer: 0,
  giant: 0,
  notes: note(),
};

type Change = Partial<Omit<Shot, "slots">> & {
  readonly slots?: Partial<Readonly<Record<SlotId, Slot>>>;
};

function filmFrom(start: Shot, changes: readonly (readonly [string, Change])[]): Film<Shot> {
  let now = start;
  return filmOf(
    changes.map(([name, change]) => {
      now = { ...now, notes: note(), ...change, slots: { ...now.slots, ...change.slots } };
      return [name, now];
    }),
  );
}

const both = (scale: number) => ({
  row: slot(0, scale, 1),
  apart: slot(1, scale, 1),
});
const longer = (blocks: number): Change => ({
  each: log(blocks),
  slots: { apart: slot(0, longScale(blocks), 1), many: slot(1, longScale(blocks), 1) },
});
const filled = (device: Device, place: number): Slot => slot(place, log(timeFor(ONE, device)), 1);

export const FILM = filmFrom(START, [
  ["file", {}],
  ["goes", { notes: note("slow") }],
  ["row", {}],

  ["cut", { spread: 1, slots: { apart: slot(1, log(FIRST_SCALE), 1) }, notes: note("far") }],
  ["wait", { notes: note("far") }],
  ["runs", { notes: note("faster") }],
  ["82", { slots: both(log(APART)), answer: 1 }],

  ["sorted", { answer: 0, sorted: 1 }],
  ["reading", { light: { jumps: 0, blocks: 1 } }],
  ["jumps", { light: { jumps: 1, blocks: 0 }, notes: note("arm") }],

  ["alone", { light: { jumps: 1, blocks: 1 }, sorted: 0, slots: { row: slot(0, log(APART)) } }],
  ["up", { slots: { apart: slot(0, log(APART), 1) } }],
  ["40", { ...longer(LONG[0]), notes: note("size") }],
  ["360", longer(LONG[1])],
  ["3960", { ...longer(LONG[2]), notes: note("megabytes") }],

  [
    "devices",
    {
      there: 0,
      notes: note("wait"),
      slots: {
        apart: slot(0, longScale(LONG[2])),
        many: slot(1, longScale(LONG[2])),
        disk: filled(disk, 0),
        ssd: shows(START.slots.ssd),
      },
    },
  ],
  ["ssd", { slots: { ssd: filled(ssd, 1) }, notes: note("scale") }],
  ["together", { notes: note("together") }],
  ["memory", { slots: { memory: filled(memory, 2) }, notes: note("scale") }],

  [
    "try",
    {
      there: 1,
      spread: 0,
      each: 0,
      giant: 1,
      notes: note("onDisk", "onSsd", "inMemory"),
      slots: {
        disk: slot(0, log(timeFor(ONE, disk))),
        ssd: slot(1, log(timeFor(ONE, ssd))),
        memory: slot(2, log(timeFor(ONE, memory))),
        own: slot(0, log(APART), 1),
      },
    },
  ],
]);
