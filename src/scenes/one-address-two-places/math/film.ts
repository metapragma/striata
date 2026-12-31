/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { PAGES, PROGRAMS, type Program } from "./programs";

/** The short texts at the bottom of the picture. In the tall form, each part has its own line. */
export const NOTES = {
  system: ["The system, for example Linux,", "is always in the memory too."],
  move: [
    "The system could move the clock to make room.",
    "But a copy of all its places takes time.",
  ],
  size: ["Real pages are larger.", "Often, a page has 4,096 bytes."],
  twice: ["A program that runs two times", "has two tables."],
  writes: ["Only the system can write a table.", "Normally, it now ends the mail program."],
  threads: ["Threads are parts of one program", "that can run at the same time."],
  own: [
    "Each thread has its own registers and its own stack.",
    "But the stack lies in pages of this table.",
  ],
  try: [
    "You are the system. Click a page: its program reads there.",
    "Then click a frame in the memory: the row of this page gets it.",
  ],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

type Each = Readonly<Record<Program, number>>;

export interface Shot {
  /** 1: the two programs are two cards. 0: they are lists of pages beside the memory. */
  readonly cards: number;
  /** 1: the card shows the address that its program reads. */
  readonly reads: Each;
  /** 1: the card shows the word that the program gets. */
  readonly gets: Each;
  /** 1: all of this program is bright. */
  readonly whole: Each;
  readonly memory: number;
  /** 1: the pages of this program are there. */
  readonly pages: Each;
  /** 1: a line goes from each page of this program to its frame. */
  readonly lines: Each;
  /** 1: the picture says how large each free part of the memory is. */
  readonly holes: number;
  /** 1: the mail is there, but not in the memory. */
  readonly body: number;
  /** 0: the mail is beside the start of the memory. 1: beside its largest free part. */
  readonly beside: number;
  /** How many pages of the mail are in the memory, from the last one. */
  readonly placed: number;
  /** 0: each program is in one piece. 1: it is cut into pages. */
  readonly cut: number;
  /** 0: the memory is in one piece. 1: it is cut into frames. */
  readonly frames: number;
  /** 1: the table of this program is there. */
  readonly tables: Each;
  /** 1: this program reads the address. */
  readonly asks: Each;
  /** How much of the way to the frame is done. */
  readonly way: Each;
  /** 1: the picture says how the clock is moved as one piece. */
  readonly shift: number;
  /** 1: the picture says which page and which place an address means. */
  readonly split: number;
  /** 1: the clock reads, but the picture is about the mail. Its two numbers stay. */
  readonly aside: number;
  /** 1: the mail reads the place of the clock as an address. */
  readonly wrong: number;
  /** 1: the picture says which page this is. */
  readonly wrongPage: number;
  /** 1: the picture says that there is no row. */
  readonly noRow: number;
  readonly stopped: number;
  /** 1: all rows of the table of the mail are bright, and the frame that none of them has. */
  readonly look: number;
  /** 1: a second thread of the clock reads too. */
  readonly thread: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person reads. */
  readonly own: number;
}

const only = (...programs: readonly Program[]): Each => lit(PROGRAMS, programs);
const BOTH = only("clock", "mail");
const NONE = only();
const note = (...ids: readonly NoteId[]) => lit(NOTE_IDS, ids);

const START: Shot = {
  cards: 1,
  reads: NONE,
  gets: NONE,
  whole: NONE,
  memory: 0,
  pages: NONE,
  lines: NONE,
  holes: 0,
  body: 0,
  beside: 0,
  placed: 0,
  cut: 0,
  frames: 0,
  tables: NONE,
  asks: NONE,
  way: NONE,
  shift: 0,
  split: 0,
  aside: 0,
  wrong: 0,
  wrongPage: 0,
  noRow: 0,
  stopped: 0,
  look: 0,
  thread: 0,
  notes: forAll(NOTE_IDS, () => 0),
  own: 0,
};

export const FILM = filmOf(
  shotsFrom(START, { notes: note() }, [
    ["two programs", {}],
    ["clock reads", { reads: only("clock"), whole: only("clock") }],
    ["noon", { gets: only("clock") }],
    ["mail reads", { reads: BOTH, whole: only("mail") }],
    ["hello", { gets: BOTH }],
    ["both", { whole: BOTH }],

    ["only the clock", { cards: 0, whole: only("clock"), pages: only("clock"), memory: 1 }],
    ["from its place", { lines: only("clock"), notes: note("system") }],
    ["plus its place", { asks: only("clock"), shift: 1 }],
    ["the place", { way: only("clock") }],

    ["mail comes", { asks: NONE, whole: only("mail"), body: 1 }],
    // The way of the clock goes back while nobody sees it.
    ["holes", { holes: 1, shift: 0, way: NONE }],
    ["too long", { beside: 1, notes: note("move") }],

    ["pages", { cut: 1, notes: note("size") }],
    ["frames", { frames: 1, holes: 0, notes: note("size") }],
    ["placed", { placed: PAGES }],
    ["clock table", { tables: only("clock"), whole: only("clock") }],
    [
      "mail table",
      { tables: BOTH, pages: BOTH, lines: BOTH, whole: only("mail"), notes: note("twice") },
    ],

    ["again", { whole: NONE, asks: BOTH, split: 1 }],
    ["clock leads", { way: only("clock") }],
    ["mail leads", { way: BOTH }],

    // The clock still reads: its word is at the place with this number.
    ["asked", { asks: only("clock"), wrong: 1 }],
    ["wrong page", { wrongPage: 1, aside: 1 }],
    ["no row", { noRow: 1 }],
    ["stopped", { stopped: 1, notes: note("writes") }],
    ["not there", { look: 1, notes: note("writes") }],

    ["nobody reads", { look: 0, wrong: 0, asks: NONE }],
    ["ready", { way: NONE, aside: 0, thread: 1 }],
    ["threads", { asks: only("clock"), notes: note("threads") }],
    ["one table", { way: only("clock"), notes: note("own") }],

    ["try", { own: 1, notes: note("try") }],
  ]),
);
