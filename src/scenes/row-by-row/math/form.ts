/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import type { PillForm } from "../../../math/parts";
import type { Order } from "./plan";

/** The place of one order of the work. */
export interface PanelForm {
  readonly left: number;
  /** The baseline of its name, and the top of its first row. */
  readonly name: number;
  readonly top: number;
  /** The baselines of the names of the lanes, and of the words below them. */
  readonly heads: { readonly name: number; readonly words: number } | null;
}

export interface Form {
  readonly panels: Readonly<Record<Order, PanelForm>>;
  readonly rows: { readonly pitch: number; readonly height: number };
  /**
   * The width of a card with the day, and without it. `tile`: the width of the tile of the pilot at the
   * left end of a card.
   */
  readonly card: { readonly full: number; readonly short: number; readonly tile: number };
  /** The space between two lanes, without a sort and with a sort. */
  readonly gap: { readonly plain: number; readonly sorted: number };
  /** The space around the cards of a lane. */
  readonly pad: number;
  /**
   * The places in a card: the left end of the id and of the name, and the right end of the day. The code
   * is beside the id first, and then beside the tile of the pilot.
   */
  readonly texts: {
    readonly id: number;
    readonly code: number;
    readonly codeAfter: number;
    readonly day: number;
  };
  readonly wire: number;
  /** The clock: a line of cells for each order, with its name. `lines`: the upper ends of the two lines. */
  readonly clock: {
    readonly names: number;
    readonly words: Readonly<Record<Order, string>>;
    readonly left: number;
    readonly size: Place;
    readonly gap: number;
    readonly lines: Readonly<Record<Order, number>>;
  };
  /** The conditions, and at `sortAt` the choice to have no sort. */
  readonly chips: PillForm & { readonly sortAt: Place };
  readonly sizes: {
    readonly value: number;
    readonly data: number;
    readonly panel: number;
    readonly lane: number;
    readonly words: number;
    readonly move: number;
    readonly name: number;
  };
  readonly note: { readonly at: Place; readonly size: number };
}

/** The names of the two orders. */
export const NAMES: Readonly<Record<Order, string>> = {
  "by operation": "operation by operation",
  "by row": "row by row",
};

const NOTE = LABEL_STYLES.note.size;
const [LEFT] = CAPTION;

export const WIDE: Form = {
  panels: {
    "by operation": { left: LEFT, name: -25, top: -12.8, heads: { name: -18.6, words: -14.9 } },
    "by row": { left: 3.78, name: -25, top: -12.8, heads: { name: -18.6, words: -14.9 } },
  },
  rows: { pitch: 5.8, height: 5.1 },
  card: { full: 19.5, short: 17.6, tile: 8.9 },
  gap: { plain: 7, sorted: 1.26 },
  pad: 0.4,
  texts: { id: 0.8, code: 5.7, codeAfter: 9.6, day: 18.7 },
  wire: 0.35,
  clock: {
    names: LEFT,
    words: NAMES,
    left: -43.5,
    size: [9.4, 4.9],
    gap: 1.1,
    lines: { "by operation": 25.2, "by row": 31.1 },
  },
  chips: { at: [LEFT, 41.3], sortAt: [3.78, 41.3], height: 4.9, room: 2, gap: 2, size: 3.6 },
  sizes: { value: 3.4, data: 2.6, panel: 5.6, lane: 3.9, words: 2.95, move: 3.6, name: NOTE },
  note: { at: [LEFT, 48.8], size: NOTE },
};

export const TALL: Form = {
  panels: {
    "by operation": { left: -38, name: -37.3, top: -35.4, heads: { name: -46.6, words: -43.2 } },
    "by row": { left: -38, name: -3.2, top: -1.4, heads: null },
  },
  rows: { pitch: 4.7, height: 4.1 },
  card: { full: 18.7, short: 17.1, tile: 8.6 },
  gap: { plain: 7, sorted: 1.4 },
  pad: 0.35,
  texts: { id: 0.6, code: 5.4, codeAfter: 9.2, day: 18.1 },
  wire: 0.3,
  clock: {
    names: -38,
    // Here, there is no room for the full names.
    words: { "by operation": "by operation", "by row": "by row" },
    left: -21.5,
    size: [4.4, 4.2],
    gap: 0.56,
    lines: { "by operation": 29.2, "by row": 34 },
  },
  chips: { at: [-38, 42.5], sortAt: [24, 42.5], height: 4.3, room: 1.4, gap: 1.2, size: 3 },
  sizes: { value: 3.4, data: 2.5, panel: 3.7, lane: 3.7, words: 2.5, move: 2.7, name: 2.6 },
  note: { at: [-38, 48.8], size: 2.95 },
};
