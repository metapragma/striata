/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { CLOCK, find } from "./world";

/** The short texts at the bottom of the picture. In the tall form, each part has its own line. */
export const NOTES = {
  page: ["Page 98 has the addresses", "from 9800 to 9899."],
  entry: ["An entry is one box of the table.", "It gives the frame of one page."],
  index: ["An entry does not say its page.", "Its place in the table is the number of the page."],
  real: [
    "With 48-bit addresses and pages of 4,096 bytes, one table",
    "would need 69 billion entries of 8 bytes: 550 GB.",
  ],
  frames: [
    "Here an entry takes 10 places in the memory.",
    "So a part takes 100, like a page: it fits in one frame.",
  ],
  sum: ["10 entries in the directory,", "and 10 in each of the 2 parts."],
  looks: [
    "Many real computers need up to 4 or 5 looks.",
    "If the page is in the short list (the TLB), they need none.",
  ],
  ends: ["Page 42 does not belong to the clock,", "so the system normally ends the program."],
  measured: [
    "Measured: 1,000 pages side by side need 12 kB of tables.",
    "With 2 MB from one page to the next, they need 4,008 kB.",
  ],
  try: ["Click an empty box to give the clock a page.", "In row 4, box 2 is page 42."],
} as const;
type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The two addresses that the clock reads: the first one has a page, and the second one has none. */
export const ADDRESSES = { found: 9830, none: 4230 } as const;
export type AddressId = keyof typeof ADDRESSES;
export const ADDRESS_IDS = Object.keys(ADDRESSES) as readonly AddressId[];

/** What the processor finds for each of them. */
export const WAYS = {
  found: find(CLOCK, ADDRESSES.found),
  none: find(CLOCK, ADDRESSES.none),
} as const;

/** The page for which the processor looks in vain, if the empty entries are gone. */
export const LOST = WAYS.found.page;

/** The numbers of entries: for one table, for the parts of the clock, and for pages far apart. */
export const COUNT_IDS = ["whole", "parts", "apart"] as const;
type CountId = (typeof COUNT_IDS)[number];

/** The numbers of a shot. Between two shots, each number is on its way. */
export interface Look {
  /** 1: the pages that the clock uses are bright. */
  readonly used: number;
  /** 1: there is an entry in the place of each page. */
  readonly table: number;
  /** 1: the entries without a frame are there, too. */
  readonly empty: number;
  /** 1: the full entries stand one after the other, without a gap. */
  readonly close: number;
  /** 1: the entry of page 98 is bright, at its wrong place. */
  readonly wrong: number;
  /** 1: the processor looks at the place of page 98, and the entry is not there. */
  readonly lost: number;
  /** 1: the table is cut into parts. */
  readonly cut: number;
  /** 1: the parts with only empty entries are there, too. */
  readonly all: number;
  readonly directory: number;
  /** 1: a line goes from the directory to each part that has a frame. */
  readonly joined: number;
  /** 1: the directory says none for the parts with only empty entries. */
  readonly none: number;
  readonly address: Readonly<Record<AddressId, number>>;
  /** The way of a look-up: the entry of the directory, the line to the part, and the entry there. */
  readonly first: Readonly<Record<AddressId, number>>;
  /** 1: the bright line is at the part. It does not run back: it goes with the light of `first`. */
  readonly way: number;
  readonly second: number;
  readonly place: number;
  readonly stopped: number;
  /** 1: ten pages far apart, and not the pages of the clock. */
  readonly apart: number;
  readonly counts: Readonly<Record<CountId, number>>;
  /** 1: this number of entries is the last result. */
  readonly result: Readonly<Record<CountId, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person gives the clock one more page. */
  readonly own: number;
}

const note = (...bright: readonly NoteId[]): Look["notes"] => lit(NOTE_IDS, bright);
const address = (...bright: readonly AddressId[]) => lit(ADDRESS_IDS, bright);
const counts = (...bright: readonly CountId[]) => lit(COUNT_IDS, bright);

const START: Look = {
  used: 0,
  table: 0,
  empty: 0,
  close: 0,
  wrong: 0,
  lost: 0,
  cut: 0,
  all: 1,
  directory: 0,
  joined: 0,
  none: 0,
  address: address(),
  first: address(),
  way: 0,
  second: 0,
  place: 0,
  stopped: 0,
  apart: 0,
  counts: counts(),
  result: counts(),
  notes: note(),
  own: 0,
};
/** Two parts that show for one shot only. They do not stay. */
const ONCE = { notes: note(), used: 0 };

const SHOTS: readonly (readonly [name: string, change: Partial<Look>])[] = [
  ["start", { notes: note("page") }],
  ["six pages", { used: 1, notes: note("page") }],
  ["ask", { notes: note("entry") }],
  [
    "one for each",
    {
      table: 1,
      empty: 1,
      counts: counts("whole"),
      result: counts("whole"),
      notes: note("entry"),
    },
  ],
  ["only the full", { empty: 0, counts: counts() }],
  ["close up", { close: 1 }],
  ["place 4", { wrong: 1, notes: note("index") }],
  ["place 98", { lost: 1, notes: note("index") }],
  [
    "all stay",
    { empty: 1, close: 0, wrong: 0, lost: 0, counts: counts("whole"), notes: note("real") },
  ],

  ["cut", { cut: 1 }],
  ["directory", { directory: 1, notes: note("frames") }],
  ["joined", { joined: 1, notes: note("frames") }],
  ["says none", { none: 1 }],
  ["keep 2", { all: 0 }],
  ["thirty", { counts: counts("whole", "parts"), result: counts("parts"), notes: note("sum") }],

  ["address", { address: address("found") }],
  ["first look", { first: address("found") }],
  ["to the part", { way: 1 }],
  ["second look", { second: 1 }],
  ["place", { place: 1 }],
  ["two looks", { notes: note("looks") }],
  ["other address", { address: address("none"), first: address(), second: 0, place: 0 }],
  ["none", { first: address("none") }],
  ["stopped", { stopped: 1, notes: note("ends") }],

  [
    "far apart",
    {
      address: address(),
      first: address(),
      stopped: 0,
      apart: 1,
      counts: counts("whole", "parts", "apart"),
      result: counts("apart"),
    },
  ],
  ["together", { notes: note("measured") }],

  [
    "try",
    { apart: 0, counts: counts("whole", "parts"), result: counts("parts"), notes: note("try") },
  ],
  ["own", { own: 1, notes: note("try") }],
];

export const FILM = filmOf(shotsFrom(START, ONCE, SHOTS));
