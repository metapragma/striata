/**
 * Ada adds a line to her plan. Three parts of the disk must change, and a crash can come
 * after any number of these writes. So a crash can leave eight disks.
 */

/** The three writes, in the order of their parts on the disk: file 7, block 5 and the map. */
export const WRITES = ["file", "block", "map"] as const;
export type Write = (typeof WRITES)[number];

export const FILE = 7;
/** The plan is in this block already. */
export const FULL = 3;
/** The plan needs this block, too. */
export const NEXT = 5;

/** What the disk has before each write, and after it. */
export const VALUES = {
  file: { before: `${FULL}`, after: `${FULL}, ${NEXT}` },
  // The words of file 4, which Ada has removed in the scene `name-is-a-line`.
  block: { before: "visa, keys", after: "Kyiv to Lviv" },
  map: { before: `${NEXT} free`, after: `${NEXT} taken` },
} as const satisfies Record<Write, { before: string; after: string }>;
export const FIRST_WORDS = "Oslo to Kyiv";

/** A disk that a crash can leave: the writes that are done. */
export interface Disk {
  readonly id: string;
  readonly done: readonly Write[];
}

export const DISKS: readonly Disk[] = Array.from({ length: 2 ** WRITES.length }, (_, n) =>
  diskOf(WRITES.filter((_write, i) => (n >> i) % 2 === 1)),
);

function diskOf(done: readonly Write[]): Disk {
  return { id: done.length === 0 ? "none" : done.join("+"), done };
}

/** The disk with these writes. Their order is not important. */
export function diskWith(...writes: readonly Write[]): Disk {
  const { id } = diskOf(WRITES.filter((write) => writes.includes(write)));
  const disk = DISKS.find((one) => one.id === id);
  if (disk === undefined) {
    throw new Error(`There is no disk "${id}".`);
  }
  return disk;
}

/** What is wrong on a disk, and what is not. */
export type Result = "old plan" | "new plan" | "wrong words" | "looks free" | "lost";

export function resultOf({ done }: Disk): Result {
  const [file, block, map] = WRITES.map((write) => done.includes(write));
  if (file === true) {
    return block === true ? (map === true ? "new plan" : "looks free") : "wrong words";
  }
  return map === true ? "lost" : "old plan";
}

export const isWrong = (disk: Disk): boolean => !["old plan", "new plan"].includes(resultOf(disk));

/** One write: a line from a disk to a disk with one more finished write. */
export interface Edge {
  readonly key: string;
  readonly write: Write;
  readonly from: Disk;
  readonly to: Disk;
}

export const EDGES: readonly Edge[] = DISKS.flatMap((from) =>
  WRITES.filter((write) => !from.done.includes(write)).map((write) => ({
    key: `${from.id} > ${write}`,
    write,
    from,
    to: diskWith(...from.done, write),
  })),
);

const isPart = (small: Disk, large: Disk): boolean =>
  small.done.every((write) => large.done.includes(write));

/** The lines of all orders that go through a disk. */
export const edgesThrough = (disk: Disk): readonly Edge[] =>
  EDGES.filter(({ from, to }) => isPart(to, disk) || isPart(disk, from));

/** The disks of one column: all disks with this number of finished writes. */
export const disksAfter = (writes: number): readonly Disk[] =>
  DISKS.filter(({ done }) => done.length === writes);

/** After a crash in the story, only the file is written. */
export const CRASHED = diskWith("file");
/** The last disk before the end, if the file is written last. */
export const MILD = diskWith("block", "map");
