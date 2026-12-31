/**
 * A disk that never overwrites a block. Each file and each folder is one block. The block of a folder has
 * the numbers of the blocks below it. A block that changes goes to a free place, so its number changes, and
 * the block above it must change too.
 */

export const FILES = ["sun", "sea", "list", "plan"] as const;
export type FileName = (typeof FILES)[number];
export type Place = FileName | "photos" | "notes" | "root";

/** The places in the tree. A block below is written before the block above it. */
const BELOW: Readonly<Record<Place, readonly Place[]>> = {
  sun: [],
  sea: [],
  list: [],
  plan: [],
  photos: ["sun", "sea"],
  notes: ["list", "plan"],
  root: ["photos", "notes"],
};
const PLACES = Object.keys(BELOW) as readonly Place[];
/** How many changes a person can add to the one of the story. The picture has room for them. */
export const CHANGES = 2;

export interface Block {
  /** Blocks have the numbers 1, 2, 3 ... in the order in which they are written. */
  readonly number: number;
  readonly place: Place;
  /** The numbers of the blocks below it, that are in this block. */
  readonly names: readonly number[];
  /** The block of the same place before this one. Null: a block of the first tree. */
  readonly old: Block | null;
}
export interface Disk {
  readonly blocks: readonly Block[];
  /** The root of each tree: at the start, and after each change. */
  readonly roots: readonly number[];
}

/** The disk after some changes. Each change is one file, and it gets its own root. */
export function diskAfter(changes: readonly FileName[]): Disk {
  const blocks: Block[] = [];
  const now = new Map<Place, Block>();
  const numberOf = (place: Place): number => {
    const block = now.get(place);
    if (block === undefined) {
      throw new Error(`${place} has no block.`);
    }
    return block.number;
  };
  const write = (place: Place): void => {
    const names = BELOW[place].map(numberOf);
    const block = { number: blocks.length + 1, place, names, old: now.get(place) ?? null };
    blocks.push(block);
    now.set(place, block);
  };
  PLACES.forEach(write);
  const roots = [numberOf("root")];
  for (const file of changes) {
    const isNew = new Set<Place>([file]);
    for (const place of PLACES) {
      if (isNew.has(place) || BELOW[place].some((below) => isNew.has(below))) {
        isNew.add(place);
        write(place);
      }
    }
    roots.push(numberOf("root"));
  }
  return { blocks, roots };
}

/** The numbers of all blocks to which a root leads. */
export function treeOf({ blocks }: Disk, root: number): readonly number[] {
  const block = blocks[root - 1];
  if (block === undefined) {
    throw new Error(`The disk has no block ${root}.`);
  }
  return [root, ...block.names.flatMap((name) => treeOf({ blocks, roots: [] }, name))];
}

/** The root of the last change. The start names it. */
export const newestOf = ({ roots }: Disk): number => Math.max(...roots);
