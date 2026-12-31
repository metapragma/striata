/**
 * The memory, the disk, and the tables of the programs. A touch of a page changes them in small
 * steps, and each step is a world of its own. Nothing here knows the picture.
 */

export const PROGRAMS = ["clock", "second"] as const;
export type Program = (typeof PROGRAMS)[number];
export const NAMES: Readonly<Record<Program, string>> = { clock: "clock", second: "clock 2" };

/** How many places a page has, and a frame. Each word stands at the place 30 of its page. */
export const PAGE = 100;
export const PLACE = 30;
/** An address at the word of a page, with three digits. */
export const addressOf = (page: number): string => `${page}${PLACE}`;
export const FRAMES = 10;
/** The pages that a program has, and the pages that the picture shows. */
export const PAGES = 4;
export const SHOWN = 6;

/** A row of a table that leads to a frame. `read`: the program can read there, but not write. */
export interface InFrame {
  readonly frame: number;
  readonly read: boolean;
}
/** A row of a page that was in the memory, and had to leave. `disk` is the id of its content. */
export interface OnDisk {
  readonly disk: string;
}
/**
 * A row of a table. "none": the program does not have this page. "later": it has the page, and no
 * frame has it yet.
 */
export type Row = InFrame | OnDisk | "none" | "later";
export type Table = readonly Row[];
export const isInFrame = (row: Row | undefined): row is InFrame =>
  typeof row === "object" && "frame" in row;
export const isOnDisk = (row: Row | undefined): row is OnDisk =>
  typeof row === "object" && "disk" in row;

/** Where the content of a page comes from. A frame is the source of a copy. */
export type Source = { readonly file: number } | { readonly frame: number } | "zeros" | "moved";

/** The content of a page. `word` null: only zeros. Two contents never have the same id. */
export interface Content {
  readonly id: string;
  readonly by: Program;
  readonly page: number;
  readonly word: string | null;
  readonly from: Source;
}
/** What a frame holds. "taken": the system has it for a moment, to fill it. */
export type Held = Content | "system" | "other" | "free" | "taken";
export const isContent = (held: Held | undefined): held is Content => typeof held === "object";

export interface World {
  readonly tables: Readonly<Record<Program, Table>>;
  readonly frames: readonly Held[];
  /** The frames with pages, the one that was filled first at the start. */
  readonly filled: readonly number[];
  /** The pages that had to leave the memory. */
  readonly moved: readonly Content[];
}

/** The first pages of the clock are in its program file. The others are new. */
export const FILE: readonly string[] = ["alarm", "hand"];
/** The frames that are free at the start. */
const FREE = [3, 5];
/** The frames of the programs that end later. */
const ENDS = [6, 7, 8, 9];

const each = <Item>(count: number, item: (n: number) => Item): readonly Item[] =>
  Array.from({ length: count }, (_, n) => item(n));
const replaced = <Item>(items: readonly Item[], at: number, item: Item): readonly Item[] =>
  items.map((old, n) => (n === at ? item : old));

export const START: World = {
  tables: {
    clock: each(SHOWN, (page) => (page < PAGES ? "later" : "none")),
    second: each(SHOWN, () => "none"),
  },
  frames: each(FRAMES, (frame) =>
    frame === 0 ? "system" : FREE.includes(frame) ? "free" : "other",
  ),
  filled: [],
  moved: [],
};

const inFrame = (world: World, frame: number, held: Held): World => ({
  ...world,
  frames: replaced(world.frames, frame, held),
});
const inRow = (world: World, program: Program, page: number, row: Row): World => ({
  ...world,
  tables: { ...world.tables, [program]: replaced(world.tables[program], page, row) },
});

/** All frames that nobody uses now. */
export const freeIn = ({ frames }: World): readonly number[] =>
  frames.flatMap((held, frame) => (held === "free" ? [frame] : []));

/** Changes each row of all tables. */
const inAllRows = (world: World, change: (row: Row) => Row): World => ({
  ...world,
  tables: {
    clock: world.tables.clock.map(change),
    second: world.tables.second.map(change),
  },
});

/**
 * The page that is in the memory for the longest time goes to the disk. Its rows say so. A real
 * system has other rules, and it does not write a page again that is still in its file.
 */
function leave(world: World): World {
  const [frame = 0, ...filled] = world.filled;
  const held = world.frames[frame];
  if (!isContent(held)) {
    throw new Error("No page can leave the memory.");
  }
  const gone = { ...inFrame(world, frame, "free"), filled, moved: [...world.moved, held] };
  return inAllRows(gone, (row) =>
    isInFrame(row) && row.frame === frame ? { disk: held.id } : row,
  );
}

/** What happens at a touch. */
export type Kind = "passes" | "ends" | "zeros" | "file" | "disk" | "copy" | "alone";

export interface Touch {
  readonly kind: Kind;
  /** The frame at the end, or null: the program ends. */
  readonly frame: number | null;
  /** After a page had to leave. The same as before, if a frame was free. */
  readonly left: World;
  /** The system has taken a free frame. */
  readonly taken: World;
  /** The content of the page is in the frame. */
  readonly filled: World;
  /** The row leads to the frame. */
  readonly row: World;
  /** The same instruction has run again. */
  readonly done: World;
}

/** How many rows lead to this frame, or to this content on the disk. */
const usersOf = ({ tables }: World, at: number | string): number =>
  PROGRAMS.flatMap((program) => tables[program]).filter(
    (row) => (isInFrame(row) && row.frame === at) || (isOnDisk(row) && row.disk === at),
  ).length;

/** An id that no content has now. */
function freshId({ frames, moved }: World, program: Program, page: number): string {
  const used = new Set([...frames.filter(isContent), ...moved].map(({ id }) => id));
  let id = `${program} in ${page}`;
  while (used.has(id)) {
    id += " new";
  }
  return id;
}

/** A program ends. Its table goes away, and what no other table needs is free. */
function ended(world: World, program: Program): World {
  const gone: World = {
    ...world,
    tables: { ...world.tables, [program]: world.tables[program].map(() => "none") },
  };
  const needed = (at: number | string): boolean => usersOf(gone, at) > 0;
  return {
    ...gone,
    frames: gone.frames.map((held, frame) => (isContent(held) && !needed(frame) ? "free" : held)),
    filled: gone.filled.filter(needed),
    moved: gone.moved.filter(({ id }) => needed(id)),
  };
}

/** A write puts its word into the frame. A read changes nothing. */
function written(world: World, frame: number, word: string | null): World {
  const held = world.frames[frame];
  return word === null || !isContent(held) ? world : inFrame(world, frame, { ...held, word });
}

/** A touch without a new frame. The four worlds before the end are the same. */
const still = (world: World, kind: Kind, frame: number | null, done: World): Touch => ({
  kind,
  frame,
  left: world,
  taken: world,
  filled: world,
  row: world,
  done,
});

/**
 * The program touches a page. `word` is what it writes there. null: it only reads. In this model, a
 * page from the program file has its frame for itself. In Linux, the frame is also a part of the
 * cache of files, so the first write there always makes a copy.
 */
export function touch(world: World, program: Program, page: number, word: string | null): Touch {
  const row = world.tables[program][page] ?? "none";
  if (row === "none") {
    return still(world, "ends", null, ended(world, program));
  }
  if (isInFrame(row) && (word === null || !row.read)) {
    return still(world, "passes", row.frame, written(world, row.frame, word));
  }
  if (isInFrame(row) && usersOf(world, row.frame) === 1) {
    const opened = inRow(world, program, page, { frame: row.frame, read: false });
    const done = written(opened, row.frame, word);
    return { ...still(world, "alone", row.frame, done), row: opened };
  }
  const own = { id: freshId(world, program, page), by: program, page };
  const [kind, content] = ((): readonly [Kind, Content] => {
    if (isInFrame(row)) {
      const held = world.frames[row.frame];
      const old = isContent(held) ? held.word : null;
      return ["copy", { ...own, word: old, from: { frame: row.frame } }];
    }
    if (isOnDisk(row)) {
      const old = world.moved.find(({ id }) => id === row.disk);
      // The copy on the disk stays as long as another program needs it.
      const id = usersOf(world, row.disk) > 1 ? own.id : row.disk;
      return ["disk", { ...own, id, word: old?.word ?? null, from: "moved" }];
    }
    const file = FILE[page];
    return file === undefined
      ? ["zeros", { ...own, word: null, from: "zeros" }]
      : ["file", { ...own, word: file, from: { file: page } }];
  })();
  const left = freeIn(world).length > 0 ? world : leave(world);
  const [frame = 0] = freeIn(left);
  const taken = inFrame(left, frame, "taken");
  const filled: World = {
    ...inFrame(taken, frame, content),
    filled: [...left.filled, frame],
    moved: left.moved.filter(({ id }) => id !== content.id),
  };
  const rows = inRow(filled, program, page, { frame, read: false });
  return { kind, frame, left, taken, filled, row: rows, done: written(rows, frame, word) };
}

/** Some other programs end, and their frames are free. */
export const othersEnd = (world: World): World =>
  ENDS.reduce((now, frame) => inFrame(now, frame, "free"), world);

/** The clock starts a copy of itself: a new table with the same rows. Now nobody can write. */
export function copied(world: World): World {
  const { tables } = inAllRows(world, (row) =>
    isInFrame(row) ? { frame: row.frame, read: true } : row,
  );
  return { ...world, tables: { clock: tables.clock, second: tables.clock } };
}
