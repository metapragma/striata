/** The places of the picture. In the wide form, the pages are in one row. On a phone, they are in one column. */
import { CAPTION, LABEL_STYLES, type Place, shifted } from "../../../math/drawing";
import type { NoteForm, PillForm } from "../../../math/parts";
import { IN_BLOCK } from "./log";

/** A text in a tile: the place of its baseline from the upper left corner of the tile. */
interface Spot {
  readonly at: Place;
  readonly size: number;
}

export type Size = readonly [width: number, height: number];

export interface Form extends NoteForm {
  /** A page, and a word that is on its way to a page. */
  readonly page: { readonly size: Size; readonly letter: Spot; readonly word: Spot };
  /** The corner of page 1, the way to the next page, and the additional way to the next block. */
  readonly flash: { readonly at: Place; readonly step: Place; readonly gap: Place };
  /** From the corner of a page to the baseline of its number. */
  readonly number: Spot & { readonly anchor: "middle" | "end" };
  /** The ground of the memory is larger than what lies on it, by this on each side. A frame goes out 3 times as far. */
  readonly around: number;
  /** The corner of the copy of page 1. The next copies follow as the pages do. */
  readonly memory: { readonly at: Place; readonly size: Size };
  /** The corner of a word at the program, and from there to the address that the program asks for. */
  readonly program: Place;
  readonly question: Spot;
  /** From the corner of a page to the corner of a word that cannot get in. */
  readonly before: Place;
  readonly entry: {
    readonly at: Place;
    readonly step: Place;
    readonly size: Size;
    readonly letter: Spot;
    /** The number of the page ends here. */
    readonly number: Spot;
  };
  /** A line of the map: from this place in an entry to this place in a page. */
  readonly wire: {
    readonly from: Place;
    readonly to: Place;
    readonly leaves: "down" | "sideways";
  };
  /** The names of the parts, each at the start of its baseline. "map" and "page" have their own ends. */
  readonly names: Readonly<Record<"program" | "memory" | "flash", Place>> & {
    readonly map: Place;
    readonly page: Place;
    readonly ends: "start" | "end";
    readonly size: number;
  };
  /** The two rows of costs. */
  readonly costs: {
    readonly at: Readonly<Record<"place" | "new", Place>>;
    /** From the start of a row to the right end of each number. */
    readonly pages: Place;
    readonly blocks: Place;
    readonly number: number;
    readonly word: number;
  };
  readonly pill: PillForm;
  readonly radius: number;
}

const { note } = LABEL_STYLES;

const LEFT = CAPTION[0];
/** The pages start at the right of the names. */
const PAGES_LEFT = -62;
const WIDE_STEP = 11.52;
const WIDE_PAGE: Size = [10.9, 11.5];

export const WIDE: Form = {
  page: {
    size: WIDE_PAGE,
    letter: { at: [1.4, 3.7], size: 3.4 },
    word: { at: [WIDE_PAGE[0] / 2, 9.3], size: 5 },
  },
  flash: { at: [PAGES_LEFT, 12.4], step: [WIDE_STEP, 0], gap: [3, 0] },
  number: { at: [WIDE_PAGE[0] / 2, 16], size: 3.3, anchor: "middle" },
  around: 0.5,
  memory: { at: [PAGES_LEFT, -13.4], size: [-LEFT - PAGES_LEFT, WIDE_PAGE[1]] },
  program: [PAGES_LEFT, -29.4],
  question: { at: [WIDE_PAGE[0] / 2, 7.4], size: 6.6 },
  before: [0, -WIDE_PAGE[1] - 1.6],
  entry: {
    at: [-9.6, -11.8],
    step: [23.1, 0],
    size: [21, 8.4],
    letter: { at: [3, 6], size: 5.6 },
    number: { at: [18, 6], size: 5.6 },
  },
  wire: { from: [10.5, 8.4], to: [WIDE_PAGE[0] / 2, 0], leaves: "down" },
  names: {
    program: [LEFT, -22.4],
    memory: [LEFT, -6.4],
    flash: [LEFT, 19.4],
    map: [-12, -6.4],
    page: [LEFT, 28.4],
    ends: "start",
    size: note.size,
  },
  costs: {
    at: { place: [LEFT, 36.2], new: [LEFT, 41.8] },
    pages: [44, 0],
    blocks: [82, 0],
    number: 5.6,
    word: note.size,
  },
  pill: { at: [-9.6, -23.6], height: 7, room: 3.6, gap: 2, size: 4.6 },
  radius: 1.2,
  half: -LEFT,
  note: { y: 48, size: note.size, line: null },
};

const TALL_LEFT = -38;
const TALL_PAGE: Size = [27, 5.8];
const TALL_STEP = 6.4;
const TALL_TOP = -42.4;

export const TALL: Form = {
  page: {
    size: TALL_PAGE,
    letter: { at: [2, 4.1], size: 3.3 },
    word: { at: [TALL_PAGE[0] / 2 + 1, 4.4], size: 4.7 },
  },
  flash: { at: [3.6, TALL_TOP], step: [0, TALL_STEP], gap: [0, 1.8] },
  number: { at: [34.4, 4.1], size: 3.3, anchor: "end" },
  around: 0.4,
  memory: { at: [TALL_LEFT, -25.6], size: [TALL_PAGE[0], 3 * TALL_STEP + TALL_PAGE[1]] },
  program: [TALL_LEFT, TALL_TOP],
  question: { at: [TALL_PAGE[0] / 2, 5], size: 5.2 },
  before: [-TALL_PAGE[0] - 2.4, 0],
  entry: {
    at: [TALL_LEFT, -25.6],
    step: [0, TALL_STEP],
    size: TALL_PAGE,
    letter: { at: [2.4, 4.6], size: 4.9 },
    number: { at: [24.6, 4.6], size: 4.9 },
  },
  wire: { from: [TALL_PAGE[0], 2.9], to: [0, 2.9], leaves: "sideways" },
  names: {
    program: [TALL_LEFT, -44.4],
    memory: [TALL_LEFT, -27.6],
    flash: [3.6, -44.4],
    map: [TALL_LEFT + TALL_PAGE[0], -27.6],
    page: [38, -44.4],
    ends: "end",
    size: 3.2,
  },
  costs: {
    at: { place: [TALL_LEFT, 7.6], new: [TALL_LEFT, 25] },
    pages: [6.4, 5.8],
    blocks: [6.4, 11.2],
    number: 5,
    word: 3.2,
  },
  pill: { at: [TALL_LEFT, -39.4], height: 6, room: 2.6, gap: 1.6, size: 3.8 },
  radius: 1,
  half: -TALL_LEFT,
  note: { y: 43.4, size: 3.3, line: 4.4 },
};

/** The upper left corner of a page. */
export const cornerOf = ({ flash: { at, step, gap } }: Form, page: number): Place => {
  const [i, block] = [page - 1, Math.floor((page - 1) / IN_BLOCK)];
  return shifted(at, i * step[0] + block * gap[0], i * step[1] + block * gap[1]);
};
/** The upper left corner of the copy of a page of the first block. */
export const copyOf = ({ flash, memory }: Form, page: number): Place =>
  shifted(memory.at, (page - 1) * flash.step[0], (page - 1) * flash.step[1]);
