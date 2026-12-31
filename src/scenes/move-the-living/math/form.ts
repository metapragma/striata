/** The places of the picture. In the wide form, the pages are in one row. On a phone, each block is a column. */
import { CAPTION, LABEL_STYLES, type Place, shifted } from "../../../math/drawing";
import type { Size, Spot, TileForm } from "../../../math/flash/tile";
import type { NoteForm, PillForm } from "../../../math/parts";
import { type Block, blockOf, IN_BLOCK } from "./ssd";

export interface Form extends NoteForm, TileForm {
  /** The upper left corner of each block, and the way from a page to the next one. */
  readonly blocks: Readonly<Record<Block, Place>>;
  readonly step: Place;
  /** From the corner of a block to the baseline of its name. */
  readonly name: Spot & { readonly anchor: "start" | "middle" };
  /** The word "copy" or "new" at a page. `on`: it is on the tile, so it has the color of dark words. */
  readonly says: Spot & { readonly anchor: "middle" | "end"; readonly on: boolean };
  /** The two places for new words, and the place of their name. */
  readonly waits: readonly [Place, Place];
  readonly waiting: Spot & { readonly anchor: "start" | "end" };
  /** The height at which a word goes from block to block. Null: it goes straight. */
  readonly lane: number | null;
  /** The line around a block: how far from its pages, and how thick. */
  readonly line: { readonly out: number; readonly width: number };
  readonly bill: Spot;
  /** The button of a block. Its place is from the corner of the block. */
  readonly button: PillForm;
  readonly again: PillForm;
  readonly rows: {
    /** The corner of the first page, the size of a page, the way to the next page, the additional space between two blocks, and the way to the next row. */
    readonly at: Place;
    readonly size: Size;
    readonly step: number;
    readonly gap: number;
    readonly down: number;
    /** From the corner of a row to the baseline of its two names. */
    readonly name: Spot;
    readonly parts: Spot & { readonly anchor: "start" | "end" };
    /** The number after the last page: the space before it, and its baseline from the top of the row. */
    readonly number: Spot;
    readonly saved: number;
  };
}

const { note } = LABEL_STYLES;

const LEFT = CAPTION[0];
const WIDE_STEP = 9.51;
const WIDE_PAGE: Size = [8.91, 11.5];
const WIDE_TOP = -9;
const wideBlock = (block: Block): Place => [
  LEFT + (block - 1) * (IN_BLOCK * WIDE_STEP + 4),
  WIDE_TOP,
];
const LANE = -27;

export const WIDE: Form = {
  page: {
    size: WIDE_PAGE,
    letter: { at: [1.2, 3.6], size: 3.3 },
    word: { at: [WIDE_PAGE[0] / 2, 9.1], size: 4.5 },
  },
  around: 0.4,
  radius: 1.1,
  blocks: { 1: wideBlock(1), 2: wideBlock(2), 3: wideBlock(3), 4: wideBlock(4) },
  step: [WIDE_STEP, 0],
  name: { at: [(3 * WIDE_STEP + WIDE_PAGE[0]) / 2, 21.6], size: note.size, anchor: "middle" },
  says: { at: [WIDE_PAGE[0] / 2, 15.4], size: 3.1, anchor: "middle", on: false },
  waits: [
    [wideBlock(4)[0] + 2 * WIDE_STEP, LANE],
    [wideBlock(4)[0] + 3 * WIDE_STEP, LANE],
  ],
  waiting: {
    at: [wideBlock(4)[0] + 2 * WIDE_STEP - 2.4, LANE + 7],
    size: note.size,
    anchor: "end",
  },
  lane: LANE,
  line: { out: 1.5, width: 0.5 },
  bill: { at: [LEFT, 31], size: 7 },
  button: { at: [6.58, 21], height: 7, room: 3.4, gap: 0, size: 4.6 },
  again: { at: [55, 28.6], height: 7, room: 3.4, gap: 2, size: 4.6 },
  rows: {
    at: [-52, -25],
    size: [2.2, 9.4],
    step: 2.42,
    gap: 0.62,
    down: 16.6,
    name: { at: [LEFT - -52, 3.7], size: 4.7 },
    parts: { at: [LEFT - -52, 8.7], size: 3.2, anchor: "start" },
    number: { at: [2.4, 7.4], size: 8 },
    saved: note.size,
  },
  half: -LEFT,
  note: { y: 48.6, size: note.size, line: null },
};

const TALL_LEFT = -38;
const TALL_PAGE: Size = [36, 6.1];
const TALL_STEP = 6.6;
const RIGHT_BLOCK = 2;
const [TALL_FIRST, TALL_SECOND] = [-32.6, 1.6];

export const TALL: Form = {
  page: {
    size: TALL_PAGE,
    letter: { at: [2, 4.2], size: 3.4 },
    word: { at: [TALL_PAGE[0] / 2, 4.6], size: 4.8 },
  },
  around: 0.4,
  radius: 1,
  blocks: {
    1: [TALL_LEFT, TALL_FIRST],
    2: [RIGHT_BLOCK, TALL_FIRST],
    3: [TALL_LEFT, TALL_SECOND],
    4: [RIGHT_BLOCK, TALL_SECOND],
  },
  step: [0, TALL_STEP],
  name: { at: [0, -2], size: 3.3, anchor: "start" },
  says: { at: [TALL_PAGE[0] - 2, 4.1], size: 2.9, anchor: "end", on: true },
  waits: [
    [TALL_LEFT, -45],
    [RIGHT_BLOCK, -45],
  ],
  waiting: { at: [TALL_LEFT, -46.6], size: 3.3, anchor: "start" },
  lane: null,
  line: { out: 0.95, width: 0.42 },
  bill: { at: [TALL_LEFT, 35.4], size: 5 },
  button: { at: [0, -4], height: 5, room: 2.2, gap: 0, size: 3.6 },
  again: { at: [TALL_LEFT, -44.4], height: 6, room: 2.6, gap: 1.6, size: 3.8 },
  rows: {
    at: [TALL_LEFT, -41],
    size: [1.18, 7],
    step: 1.3,
    gap: 0.4,
    down: 19.6,
    name: { at: [0, -2.4], size: 4.6 },
    parts: { at: [2 * -TALL_LEFT, -2.4], size: 3, anchor: "end" },
    number: { at: [1.4, 5.7], size: 6.4 },
    saved: 3,
  },
  half: -TALL_LEFT,
  note: { y: 43.4, size: 3.3, line: 4.4 },
};

/** The upper left corner of a page. */
export function cornerOf({ blocks, step }: Form, page: number): Place {
  const i = (page - 1) % IN_BLOCK;
  return shifted(blocks[blockOf(page)], i * step[0], i * step[1]);
}
/** The size of a block, from its first page to its last one. */
export const blockSize = ({ page: { size }, step }: Form): Size => [
  size[0] + (IN_BLOCK - 1) * step[0],
  size[1] + (IN_BLOCK - 1) * step[1],
];
/** The upper left corner of a page in a row. The first row is 0, and the first page is 1. */
export const cellOf = ({ rows }: Form, row: number, page: number): Place =>
  shifted(
    rows.at,
    (page - 1) * rows.step + Math.floor((page - 1) / IN_BLOCK) * rows.gap,
    row * rows.down,
  );
