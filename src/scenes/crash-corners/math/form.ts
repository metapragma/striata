/** The places of the picture, in the wide form and in the form for a phone. */
import { CAPTION, LABEL_STYLES, type LabelStyle, type Place } from "../../../math/drawing";
import { forAll } from "../../../math/film";
import type { Column } from "../../../math/table";
import type { Tile } from "../../../math/tile";
import { type Disk, WRITES, type Write } from "./story";

type Size = readonly [width: number, height: number];
export type TileColumn = "name" | "value";
/** A tile with its place. */
type Placed = Tile<TileColumn>;

interface Room {
  /** The upper left corner. */
  readonly at: Place;
  readonly size: Size;
  readonly title: Place;
}

export interface Form {
  readonly memory: Room;
  readonly disk: Room;
  readonly titleSize: number;
  /** The three writes in the memory, and the parts of the disk. `full` is block 3. */
  readonly waiting: Readonly<Record<Write, Placed>>;
  readonly tiles: Readonly<Record<Write | "full", Placed>>;
  readonly small: {
    /** The size of one of the three parts of a small disk. */
    readonly part: Size;
    readonly wordSize: number;
    /** From the middle of a disk down to the baseline of its words. */
    readonly saysDown: number;
    readonly saysSize: number;
    readonly middleOf: (disk: Disk) => Place;
    /**
     * A line starts and ends beside a disk: from its middle to these places. On a phone, the
     * words of a disk are between the disk and its lines. `bare`: the start without the words.
     */
    readonly bare: Place;
    readonly leaves: Place;
    readonly arrives: Place;
  };
  /** The place of a note below the large disk, and below the eight small ones. */
  readonly notes: { readonly at: Place; readonly low: Place; readonly size: number };
}

const column = (
  name: TileColumn,
  x: number,
  style: LabelStyle,
  size: number,
  down: number,
): Column<TileColumn> => ({ name, x, anchor: "start", style, size, down, headUp: 0 });

const ROUND = 5;
const RADII = {
  file: [ROUND, 0, 0, ROUND],
  block: [0, ROUND, ROUND, 0],
  map: [ROUND, ROUND, ROUND, ROUND],
} as const;

/** Each write goes to its own side, so equal lines are the same write. The file goes to the bad side. */
const SIDE: Readonly<Record<Write, number>> = { block: -1, map: 0, file: 1 };
const sideOf = ({ done }: Disk): number => done.reduce((sum, write) => sum + SIDE[write], 0);

/** The places of a form: three columns, the memory above, and two blocks below each other on the disk. */
interface Grid {
  readonly height: number;
  readonly left: Readonly<Record<Write, number>>;
  readonly width: Readonly<Record<Write, number>>;
  /** The upper edge of the row in the memory, and of the two blocks on the disk. */
  readonly above: number;
  readonly upper: number;
  readonly lower: number;
  readonly columns: readonly Column<TileColumn>[];
}

function placesOf({ height, left, width, above, upper, lower, columns }: Grid) {
  const tile = (part: Write, y: number): Placed => ({
    at: [left[part], y],
    size: [width[part], height],
    radii: RADII[part],
    columns,
  });
  return {
    waiting: forAll(WRITES, (part) => tile(part, above)),
    tiles: {
      // The file has lines to both blocks. So it is between them.
      file: tile("file", (upper + lower) / 2),
      full: tile("block", upper),
      block: tile("block", lower),
      map: tile("map", lower),
    },
  };
}

const LEFT = CAPTION[0];
const wide = placesOf({
  height: 14.5,
  left: { file: -50.5, block: -6, map: 50 },
  width: { file: 27, block: 48, map: 32 },
  above: -25,
  upper: -1.5,
  lower: 15,
  columns: [
    column("name", 4, "note", LABEL_STYLES.note.size, -2.4),
    column("value", 4, "value", 7, 4.5),
  ],
});

const PART_WIDE: Size = [10, 9.5];
export const WIDE: Form = {
  memory: { at: [-52.5, -27], size: [136.5, 18.5], title: [LEFT, -15.6] },
  disk: { at: [-52.5, -3.5], size: [136.5, 35], title: [LEFT, 16.1] },
  titleSize: LABEL_STYLES.name.size,
  ...wide,
  small: {
    part: PART_WIDE,
    wordSize: 3.4,
    saysDown: 9.6,
    saysSize: LABEL_STYLES.note.size,
    middleOf: (disk) => [LEFT + 15 + 44.5 * disk.done.length, 8 + 24 * sideOf(disk)],
    bare: [16.2, 0],
    leaves: [16.2, 0],
    arrives: [-16.2, 0],
  },
  notes: { at: [LEFT, 40.6], low: [LEFT, 48.2], size: LABEL_STYLES.note.size },
};

const tall = placesOf({
  height: 15,
  left: { file: -36.5, block: -12.5, map: 18.4 },
  width: { file: 17, block: 29.5, map: 18.1 },
  above: -39,
  upper: -10.5,
  lower: 7,
  columns: [column("name", 2.4, "note", 2.9, -2.6), column("value", 2.4, "value", 4.5, 4.4)],
});

export const TALL: Form = {
  memory: { at: [-38.5, -41], size: [77, 19], title: [-38, -43.6] },
  disk: { at: [-38.5, -12.5], size: [77, 36.5], title: [-38, -15.1] },
  titleSize: 5.4,
  ...tall,
  small: {
    part: [8.1, 8.5],
    wordSize: 2.9,
    saysDown: 8.1,
    saysSize: 3.1,
    middleOf: (disk) => [26.2 * sideOf(disk), -42 + 25 * disk.done.length],
    bare: [0, 5.2],
    leaves: [0, 9.8],
    arrives: [0, -5.2],
  },
  notes: { at: [-38, 34], low: [-38, 48], size: 3.1 },
};
