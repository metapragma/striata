/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { type Film, filmWith, forAll, lit, shotsFrom } from "../../../math/film";
import { mixAll, smoother } from "../../../math/motion";
import { copied, othersEnd, type Program, START, touch, type World } from "./world";

/** The short texts at the bottom of the picture. In the tall form, each part has its own line. */
export const NOTES = {
  early: [
    "Real systems often load some pages early.",
    "And they can say no to a program that is far too large.",
  ],
  waits: ["The clock only waits.", "This is not its end."],
  none: ["Pages 4 and 5 do not: their rows say none.", "Normally, a touch there ends the program."],
  system: ["The system is the program", "that controls the memory."],
  zeros: ["A free frame can still have the data of another program.", "The clock must not see it."],
  times: ["Measured on one virtual machine with Linux.", "1,000 ns are one millionth of a second."],
  others: ["Measured on the same machine.", "Another computer has other times."],
  list: ["The system knows where each page starts:", "0 and 1 in the file, 2 and 3 as zeros."],
  leaves: ["The system chooses the page.", "If no page can leave, it can end one of the programs."],
  kept: ["The word tea was only in the memory.", "So the disk must keep it."],
  read: ["The word read means: no write yet.", "So a write stops, and the system can make a copy."],
  places: ["A page has 100 places.", "The write changes only a few of them."],
  try: [
    "Click a page: its clock writes the word hi there.",
    "Each click first takes back the one before it.",
  ],
  alone: ["Only this clock has the frame now.", "So its row loses the word read."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** What a touch of one page takes, in nanoseconds. Our own measurement: see the research file. */
export const TIMES = {
  first: { note: "first write", ns: 1100 },
  second: { note: "second write", ns: 25 },
  disk: { note: "from the disk", ns: 53_000 },
} as const;
export type TimeId = keyof typeof TIMES;
export const TIME_IDS = Object.keys(TIMES) as readonly TimeId[];

/** All pages that the light can be on: in a frame, or in the program file. */
export const LIGHTS = ["file 0", "clock in 0", "clock in 1", "clock in 2", "second in 2"] as const;
type LightId = (typeof LIGHTS)[number];

/** A program reads or writes. */
export interface Reading {
  /** Two shots with the same id show the same read or write. */
  readonly id: string;
  readonly program: Program;
  readonly page: number;
  /** What it writes. null: it reads. */
  readonly word: string | null;
  /** How much of the way to the frame is done. */
  readonly way: number;
  readonly stopped: number;
  /** True: the system does not only stop the program. It ends it. */
  readonly ended: boolean;
}

/** The numbers of a shot. Between two shots, each number is on its way. */
export interface Look {
  readonly tables: Readonly<Record<Program, number>>;
  /** 1: the free frames are bright. */
  readonly free: number;
  /** 1: the rows that say "later" are bright. */
  readonly later: number;
  /** 1: the rows that say "none" are bright. */
  readonly none: number;
  readonly disk: number;
  /** 1: the place on the disk for the pages that had to leave the memory. */
  readonly room: number;
  readonly lights: Readonly<Record<LightId, number>>;
  readonly times: Readonly<Record<TimeId, number>>;
  /** 1: the second table is bright. */
  readonly rows: number;
  /** 1: the rows say that a program can read there, but not write. */
  readonly read: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person selects a page. */
  readonly own: number;
}

export interface Shot {
  readonly look: Look;
  readonly world: World;
  readonly reading: Reading | null;
}

/** The picture between two shots. `k` goes from 0 to 1, and is not soft yet. */
export interface Moment {
  readonly look: Look;
  readonly before: Shot;
  readonly after: Shot;
  readonly k: number;
}

/** What the film shows, one touch after the other. */
export const WRITE = { page: 2, word: "noon", again: "tea" } as const;
const first = touch(START, "clock", WRITE.page, WRITE.word);
const second = touch(first.done, "clock", WRITE.page, WRITE.again);
/** The two pages that the clock reads from its program file. The second one finds no free frame. */
export const FROM_FILE = 0;
export const WHEN_FULL = 1;
const file = touch(second.done, "clock", FROM_FILE, null);
const full = touch(file.done, "clock", WHEN_FULL, null);
const calm = othersEnd(full.done);
/** The page that had to leave comes back. */
const back = touch(calm, "clock", WRITE.page, null);
const both = copied(back.done);
/** The copy of the clock writes to the same page. */
export const COPY = { program: "second", page: WRITE.page, word: "party" } as const;
const copy = touch(both, COPY.program, COPY.page, COPY.word);
/** The touches of the film, and the world before the last step. */
export const TOUCHES = { first, second, file, full, back, copy } as const;
export const LAST: World = copy.done;

export const note = (...ids: readonly NoteId[]) => lit(NOTE_IDS, ids);
const light = (...ids: readonly LightId[]) => lit(LIGHTS, ids);
const time = (...ids: readonly TimeId[]) => lit(TIME_IDS, ids);

const DARK: Look = {
  tables: { clock: 0, second: 0 },
  free: 0,
  later: 0,
  none: 0,
  disk: 0,
  room: 0,
  lights: light(),
  times: time(),
  rows: 0,
  read: 0,
  notes: forAll(NOTE_IDS, () => 0),
  own: 0,
};

const reads = (
  id: string,
  program: Program,
  page: number,
  word: string | null,
  { way = 0, stopped = 0 }: { readonly way?: number; readonly stopped?: number } = {},
): Reading => ({ id, program, page, word, way, stopped, ended: false });

/** A shot changes only what it names. The notes and the lights are there for one shot only. */
interface Flat extends Look, Omit<Shot, "look"> {}
const flat = (changes: readonly (readonly [string, Partial<Flat>])[]) =>
  shotsFrom<Flat>(
    { ...DARK, world: START, reading: null },
    { notes: note(), lights: light() },
    changes,
  ).map(([name, { world, reading, ...look }]): readonly [string, Shot] => [
    name,
    { look, world, reading },
  ]);

const noon = (more: Parameters<typeof reads>[4]) =>
  reads("noon", "clock", WRITE.page, WRITE.word, more);
const tea = (more: Parameters<typeof reads>[4]) =>
  reads("tea", "clock", WRITE.page, WRITE.again, more);
const alarm = (more: Parameters<typeof reads>[4]) => reads("alarm", "clock", FROM_FILE, null, more);
const hand = (more: Parameters<typeof reads>[4]) => reads("hand", "clock", WHEN_FULL, null, more);
const party = (more: Parameters<typeof reads>[4]) =>
  reads("party", COPY.program, COPY.page, COPY.word, more);

const again = (more: Parameters<typeof reads>[4]) => reads("back", "clock", WRITE.page, null, more);

export const FILM: Film<Moment> = filmWith(
  flat([
    ["start", {}],
    ["two free", { free: 1 }],
    ["later", { free: 0, later: 1, tables: { clock: 1, second: 0 }, notes: note("early") }],

    ["noon", { later: 0, reading: noon({}) }],
    ["noon stops", { reading: noon({ stopped: 1 }), notes: note("waits") }],
    ["its page", { none: 1, notes: note("none") }],
    ["taken", { none: 0, world: first.taken, notes: note("system") }],
    ["zeros", { world: first.filled, lights: light("clock in 2"), notes: note("zeros") }],
    ["in the row", { world: first.row, lights: light("clock in 2") }],
    ["noon again", { world: first.done, reading: noon({ way: 1 }), lights: light("clock in 2") }],

    ["tea", { reading: tea({}) }],
    ["tea passes", { world: second.done, reading: tea({ way: 1 }) }],
    ["two times", { times: time("first", "second"), notes: note("times") }],

    ["alarm", { reading: alarm({}) }],
    [
      "in the file",
      {
        reading: alarm({ stopped: 1 }),
        disk: 1,
        lights: light("file 0"),
        notes: note("list"),
      },
    ],
    ["alarm comes", { world: file.filled, lights: light("clock in 0") }],
    ["alarm in the row", { world: file.row, lights: light("clock in 0") }],
    ["alarm again", { world: file.done, reading: alarm({ way: 1 }), lights: light("clock in 0") }],
    ["disk time", { times: time(...TIME_IDS), notes: note("others") }],

    ["hand", { times: time(), reading: hand({}) }],
    ["hand stops", { reading: hand({ stopped: 1 }), room: 1, notes: note("leaves") }],
    ["tea leaves", { world: full.left, lights: light("clock in 2"), notes: note("kept") }],
    ["hand comes", { world: full.filled, lights: light("clock in 1") }],
    ["hand in the row", { world: full.row, lights: light("clock in 1") }],
    ["hand again", { world: full.done, reading: hand({ way: 1 }), lights: light("clock in 1") }],

    ["others end", { world: calm, free: 1, reading: null }],
    ["tea stops", { reading: again({ stopped: 1 }) }],
    ["tea comes", { world: back.filled, free: 0, lights: light("clock in 2") }],
    ["tea in the row", { world: back.row, lights: light("clock in 2") }],
    ["tea again", { world: back.done, reading: again({ way: 1 }), lights: light("clock in 2") }],

    ["disk goes", { disk: 0, room: 0, reading: null }],
    ["clock 2", { world: both, tables: { clock: 1, second: 1 }, rows: 1 }],
    ["only read", { rows: 0, read: 1, notes: note("read") }],
    ["party", { reading: party({}) }],
    ["party stops", { reading: party({ stopped: 1 }) }],
    ["one copy", { world: copy.filled, lights: light("second in 2"), notes: note("places") }],
    ["copy in the row", { world: copy.row, lights: light("second in 2") }],
    ["party again", { world: copy.done, reading: party({ way: 1 }), lights: light("second in 2") }],
    ["still tea", { reading: reads("still", "clock", COPY.page, null, { way: 1 }) }],

    ["ready", { reading: null }],
    ["try", { own: 1, notes: note("try") }],
  ]),
  (before, after, k) => ({ look: mixAll(before.look, after.look, smoother(k)), before, after, k }),
);
