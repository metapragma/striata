/**
 * The places of the picture. In the wide form, the way goes from the left to the right. On a phone,
 * it goes from the top to the bottom, and the names of the path stand at its left.
 */
import { type Spot, spot } from "../../../math/cards";
import { CAPTION, LABEL_STYLES, type LabelStyle, type Place } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";
import { FILES, isFile, namesIn, numberOf, THINGS, type Thing } from "./disk";
import type { Head } from "./film";

/** A box from its upper left corner. */
export interface Room {
  readonly at: Place;
  readonly size: readonly [width: number, height: number];
}

export interface Form {
  /** The memory, with its name. */
  readonly memory: Room & { readonly name: Place; readonly anchor: "start" | "end" };
  /** Where the copy of each thing is in the memory. */
  readonly cards: Readonly<Record<Thing, Room>>;
  readonly radius: number;
  /** The name of a card, for example "file 6", and what a file says. */
  readonly name: { readonly file: Spot; readonly block: Spot };
  readonly says: Spot;
  /** The words of a block, or the names in a list: the first one, and the way to the next one. */
  readonly words: Spot;
  readonly next: Place;
  /** The height of the area for a click on a name. */
  readonly nameHeight: number;
  /** The way goes on to the side, or down. */
  readonly leaves: "sideways" | "down";
  /** The names of the path: as one word, and each one at its own place. */
  readonly whole: Place;
  readonly heads: Readonly<Record<Head, Place>>;
  readonly headStyle: LabelStyle;
  readonly count: { readonly at: Place; readonly size: number };
  readonly disk: {
    readonly places: Readonly<Record<Thing, Room>>;
    readonly size: number;
    /** The words above the files and above the blocks. */
    readonly names: { readonly files: Place; readonly blocks: Place; readonly size: number };
  };
  readonly pills: PillForm;
  /** The first baseline of a note, and the way to the next line. Null: one line. */
  readonly note: { readonly at: Place; readonly line: number | null };
}

/** The place of each thing on the way: how many names are before it, and its line. */
type OnWay = readonly [names: number, line: 0 | 1];
const ON_WAY: Readonly<Record<string, OnWay>> = {
  "file 2": [0, 0],
  "block 8": [0, 0],
  "file 6": [1, 0],
  "block 9": [1, 0],
  "file 10": [1, 1],
  "block 6": [1, 1],
  "file 4": [2, 0],
  "block 5": [2, 0],
  "file 7": [2, 1],
  "block 3": [2, 1],
};
const placed = (
  room: (isFile: boolean, names: number, line: 0 | 1, thing: Thing) => Room,
): Readonly<Record<Thing, Room>> =>
  Object.fromEntries(
    THINGS.map((thing) => {
      const onWay = ON_WAY[thing];
      if (onWay === undefined) {
        throw new Error(`The form has no place for ${thing}.`);
      }
      return [thing, room(isFile(thing), ...onWay, thing)];
    }),
  );

/** The places on the disk, side by side: first the files, and after a space the blocks. */
const inRow = (
  left: number,
  top: number,
  size: readonly [width: number, height: number],
  gap: number,
  space: number,
): Readonly<Record<Thing, Room>> =>
  Object.fromEntries(
    THINGS.map((thing, i) => [
      thing,
      { at: [left + i * (size[0] + gap) + (i < FILES.length ? 0 : space), top], size },
    ]),
  );

const { count, note, value } = LABEL_STYLES;
const [LEFT] = CAPTION;
const RIGHT = -LEFT;

const FILE_WIDTH = 17.8;
const BLOCK_WIDTH = 28;
const GAP = 5.232;
const PAIR = FILE_WIDTH + GAP + BLOCK_WIDTH + GAP;
const WIDE_TOPS = [-17.5, 2.5] as const;
const WIDE_DISK = inRow(LEFT, 29, [13.2, 8], 1.3, 19.86);

export const WIDE: Form = {
  memory: {
    at: [LEFT - 2.2, -19.7],
    size: [2 * (RIGHT + 2.2), 40],
    name: [LEFT, 17.6],
    anchor: "start",
  },
  cards: placed((isFile, names, line, thing) => ({
    at: [LEFT + names * PAIR + (isFile ? 0 : FILE_WIDTH + GAP), WIDE_TOPS[line]],
    size: isFile
      ? [FILE_WIDTH, 10.8]
      : [BLOCK_WIDTH, namesIn(numberOf(thing)).length > 1 ? 16.4 : 10.8],
  })),
  radius: 1.6,
  name: { file: spot(1.8, 4, "note", 3.2), block: spot(1.8, 4, "note", 3.2) },
  says: spot(1.8, 8.9, "value", 4.5),
  words: spot(1.8, 8.9, "value", 4.5),
  next: [0, 5.6],
  nameHeight: 5.6,
  leaves: "sideways",
  whole: [LEFT, -22.4],
  heads: { first: [LEFT, -22.4], second: [LEFT + PAIR, -22.4], third: [LEFT + 2 * PAIR, -22.4] },
  headStyle: "name",
  count: { at: [RIGHT, -22.4], size: count.size },
  disk: {
    places: WIDE_DISK,
    size: 4.7,
    names: { files: [LEFT, 26.6], blocks: [WIDE_DISK["block 3"]?.at[0] ?? 0, 26.6], size: 3.3 },
  },
  pills: { at: [LEFT, 45.6], height: 7.6, room: 5, gap: 3, size: value.size },
  note: { at: [LEFT, 47], line: null },
};

const TALL_LEFT = -39;
const TALL_CARD = -26.5;
const TALL_SIDE = 11;
const TALL_FILE = 7.4;
const TALL_BLOCK = 11.2;
const TALL_GAP = 3.9;
const TALL_PAIR = TALL_FILE + TALL_BLOCK + 2 * TALL_GAP;
const TALL_TOP = -48;
const TALL_DISK = inRow(TALL_LEFT, 33.4, [6.6, 6.6], 0.8, 5.6);
const tallHead = (i: number): Place => [TALL_LEFT, TALL_TOP + i * TALL_PAIR + 5.4];

export const TALL: Form = {
  memory: { at: [-28, -49.6], size: [68, 78.4], name: [37.6, -34.5], anchor: "end" },
  cards: placed((isFile, names, line) => ({
    at: [
      line === 0 ? TALL_CARD : TALL_SIDE,
      TALL_TOP + names * TALL_PAIR + (isFile ? 0 : TALL_FILE + TALL_GAP),
    ],
    size: [line === 0 ? 34 : 27, isFile ? TALL_FILE : TALL_BLOCK],
  })),
  radius: 1.4,
  name: { file: spot(1.7, 4.8, "note", 3.2), block: spot(1.7, 4, "note", 3.2) },
  says: spot(11.6, 5.1, "value", 4.4),
  words: spot(1.7, 9.4, "value", 4.4),
  next: [15.4, 0],
  nameHeight: 7,
  leaves: "down",
  whole: tallHead(0),
  heads: { first: tallHead(0), second: tallHead(1), third: tallHead(2) },
  headStyle: "value",
  count: { at: [37.6, TALL_TOP + 5.4], size: 6.4 },
  disk: {
    places: TALL_DISK,
    size: 3.9,
    names: {
      files: [TALL_LEFT, 31.6],
      blocks: [TALL_DISK["block 3"]?.at[0] ?? 0, 31.6],
      size: 3.2,
    },
  },
  pills: { at: [TALL_LEFT, 45.6], height: 7, room: 2.4, gap: 1.4, size: 3.7 },
  note: { at: [TALL_LEFT, 43 + note.size * 0.3], line: 4.4 },
};
