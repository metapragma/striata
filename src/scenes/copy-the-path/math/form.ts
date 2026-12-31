/** The places of the picture: the start at the top, and below it the three levels of the tree. */
import { CAPTION, LABEL_STYLES, type Place as Point } from "../../../math/drawing";
import { mix } from "../../../math/motion";
import type { NoteForm, PillForm } from "../../../math/parts";
import { CHANGES, FILES, type Place } from "./disk";

export type Level = "root" | "folders" | "files";
export const levelOf = (place: Place): Level =>
  place === "root" ? "root" : place === "photos" || place === "notes" ? "folders" : "files";

/** A row of blocks: its top, the width of a block, and the way to the next block of the same place. */
interface Row {
  readonly top: number;
  readonly width: number;
  readonly next: number;
}

export interface Form extends NoteForm {
  readonly rows: Readonly<Record<Level, Row>>;
  /** The left edge of the first block of each place. A new block goes to the right of the old one. */
  readonly left: Readonly<Record<Place, number>>;
  readonly height: number;
  readonly radius: number;
  /** The size of the number in a block. */
  readonly number: number;
  /** The start: its top, its size, and the size of its word. */
  readonly start: {
    readonly top: number;
    readonly size: readonly [width: number, height: number];
    readonly word: number;
  };
  /** The names of the places: the size, and where a name ends or begins, from the first block. */
  readonly names: { readonly size: number; readonly root: Point; readonly folders: Point };
  readonly fileName: { readonly y: number; readonly size: number };
  /** The space between a block and the end of a line. */
  readonly pad: number;
  readonly wide: number;
  /** The number of new blocks. Later, what the disk holds is at the same place, in the size `sum`. */
  readonly count: {
    readonly at: Point;
    readonly size: number;
    readonly sum: number;
    readonly anchor: "start" | "end";
  };
  readonly pills: PillForm;
  /** The place of the button that starts again. */
  readonly again: Point;
}

const { note } = LABEL_STYLES;
const [LEFT] = CAPTION;

/** The blocks that one place can have: the first one, the one of the story, and those of the person. */
const MOST = 2 + CHANGES;

type Rows = Form["rows"];
/**
 * The files go from the left edge to the right edge, with room for `MOST` blocks each. Each block above
 * them is over the middle of its two blocks. `aside`: more room at the left of the folders, for their names.
 */
function lefts(edge: number, { root, folders, files }: Rows, aside = 0): Form["left"] {
  const way = (-2 * edge - (MOST - 1) * files.next - files.width) / (FILES.length - 1);
  const [sun, sea, list, plan] = [0, 1, 2, 3].map((i) => edge + i * way) as [
    number,
    number,
    number,
    number,
  ];
  const over = (a: number, b: number, own: Row, other: Row) =>
    mix(a, b, 0.5) + (own.width - other.width) / 2 + aside;
  const [photos, notes] = [over(sun, sea, files, folders), over(list, plan, files, folders)];
  return { sun, sea, list, plan, photos, notes, root: over(photos, notes, folders, root) - aside };
}

const wideRows = {
  root: { top: -12.4, width: 8.6, next: 9.8 },
  folders: { top: 5.8, width: 8.6, next: 9.8 },
  files: { top: 24, width: 8.6, next: 9.8 },
};
export const WIDE: Form = {
  rows: wideRows,
  left: lefts(LEFT, wideRows),
  height: 7,
  radius: 1.4,
  number: 5,
  start: { top: -29.4, size: [15.4, 6.8], word: 5 },
  names: { size: 5, root: [-2.2, 5.1], folders: [-2.2, 5.1] },
  fileName: { y: 36.6, size: 5 },
  pad: 0.8,
  wide: 0.4,
  count: { at: [-LEFT, -16.4], size: 9, sum: 5, anchor: "end" },
  pills: { at: [LEFT, 45.4], height: 7.4, room: 2.6, gap: 1.3, size: 4.4 },
  again: [57.2, 45.4],
  half: -LEFT,
  note: { y: 47.4, size: note.size, line: null },
};

const tallRows = {
  root: { top: -31, width: 6.4, next: 7.6 },
  folders: { top: -13.4, width: 5, next: 5.6 },
  files: { top: 4, width: 4.15, next: 4.5 },
};
export const TALL: Form = {
  rows: tallRows,
  left: lefts(-37.4, tallRows, 1.8),
  height: 5.6,
  radius: 1,
  number: 3.5,
  start: { top: -46.4, size: [12, 5.6], word: 4 },
  names: { size: 3.7, root: [-1.2, 4], folders: [-1.2, 3.9] },
  fileName: { y: 14, size: 4 },
  pad: 0.7,
  wide: 0.32,
  count: { at: [-37.4, 24.4], size: 7, sum: 4.4, anchor: "start" },
  pills: { at: [-37.4, 38.4], height: 6.4, room: 2.8, gap: 1.4, size: 3.6 },
  again: [-37.4, 45.6],
  half: 37.4,
  note: { y: 34.4, size: 3.3, line: 5 },
};
