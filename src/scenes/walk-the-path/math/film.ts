/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmWith, lit, shotsFrom } from "../../../math/film";
import { missing, type Path, readsOf, THINGS, type Thing, wordsOfPath } from "./disk";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  entry: ["A file is an entry in a table.", "It says in which block its content is."],
  fixed: ["Many Unix file systems", "use this number for the folder /."],
  other: ["File 6 and block 6 are two different things."],
  alone: ["A real read brings many file entries,", "so it can be fewer reads."],
  root: ["The folder / is a name of the path, too."],
  long: ["A folder with many names", "can cost more reads."],
  room: ["It keeps them as long as it has room."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export type Ask = "next" | "count";
export const ASKS: readonly Ask[] = ["next", "count"];

/** The three names of the longest path: `/`, a folder, and a name in it. */
export type Head = "first" | "second" | "third";
export const HEADS: readonly Head[] = ["first", "second", "third"];

/** The state of the picture at a moment of rest. */
export interface Shot {
  /** The path that the program wants. */
  readonly path: Path;
  /** 0: the path is one word. 1: each name is at its own reads. */
  readonly apart: number;
  readonly heads: Readonly<Record<Head, number>>;
  readonly disk: number;
  /** 1: the memory has a copy of this thing. */
  readonly there: Readonly<Record<Thing, number>>;
  /** The copies that the caption talks about, and the places on the disk. */
  readonly bright: Readonly<Record<Thing, number>>;
  readonly places: Readonly<Record<Thing, number>>;
  /** The names in a list that nobody asks for now. Each name has its path as its key. */
  readonly aside: Readonly<Record<string, number>>;
  /** How many reads the path has cost until now. Null: nobody counts. */
  readonly count: number | null;
  /** 1: the count is the answer. */
  readonly answer: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  readonly asks: Readonly<Record<Ask, number>>;
  readonly buttons: number;
}

/** The picture between two shots: how far it is from the first one to the second one, from 0 to 1. */
export interface Moment {
  readonly before: Shot;
  readonly after: Shot;
  readonly k: number;
}

const things = (all: readonly Thing[]) => lit(THINGS, all);
const talks = (...all: readonly Thing[]) => ({ bright: things(all) });
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const ask = (id: Ask) => ({ asks: lit(ASKS, [id]) });
const heads = (...all: readonly Head[]) => ({ heads: lit(HEADS, all) });

const LIST: Path = ["Ada", "list"];
const PLAN: Path = ["Ada", "plan"];
/** All names of the disk. The person can choose one in the last step. */
export const PATHS: readonly Path[] = [["Ada"], LIST, PLAN, ["Ben"], ["Ben", "trip"]];
const KEYS = PATHS.map(wordsOfPath);
const aside = (...all: readonly string[]) => ({ aside: lit(KEYS, all) });
const SIX = readsOf(LIST);

const START: Shot = {
  path: LIST,
  apart: 0,
  ...heads(...HEADS),
  disk: 0,
  there: things([]),
  ...talks(),
  places: things([]),
  ...aside(),
  count: null,
  answer: 0,
  notes: lit(NOTE_IDS, []),
  asks: lit(ASKS, []),
  buttons: 0,
};
/** A note, a question and a bright place on the disk are there for one shot only. */
const ONCE = { notes: START.notes, asks: START.asks, places: START.places };

/** The disk reads the next thing of a path. The memory has the things before it. */
const read = (path: Path, memory: readonly Thing[], number: number) => {
  const reads = missing(path, memory);
  const thing = reads[number - 1];
  if (thing === undefined) {
    throw new Error(`The path needs no read ${number}.`);
  }
  return {
    there: things([...memory, ...reads.slice(0, number)]),
    bright: things([thing]),
    places: things([thing]),
    count: number,
  };
};
const first = (number: number) => read(LIST, [], number);

export const FILM = filmWith<Shot, Moment>(
  [
    ["start", START],
    ...shotsFrom<Shot>(START, ONCE, [
      ["disk", { disk: 1, places: things(THINGS), ...note("entry") }],
      ["numbers", { places: things(THINGS) }],
      ["apart", { apart: 1 }],

      ["file 2", { ...first(1), ...heads("first"), ...note("fixed") }],
      ["block 8", first(2)],
      ["Ada is 6", { ...heads("second"), ...aside("/Ben") }],
      ["ask next", { ...talks(), ...ask("next") }],

      ["file 6", first(3)],
      ["other number", { places: things(["file 6"]), ...note("other") }],
      ["block 9", first(4)],
      ["list is 4", { ...heads("third"), ...aside("/Ben", "/Ada/plan") }],
      ["file 4", first(5)],
      ["block 5", first(6)],

      [
        "six",
        { ...talks(...SIX), places: things(SIX), answer: 1, ...heads(...HEADS), ...note("alone") },
      ],
      ["two for each", { ...note("root") }],
      ["file, then block", { ...note("long") }],
      ["no shorter way", {}],

      ["memory", { ...aside(), count: null, answer: 0, ...heads(), ...note("room") }],
      ["plan", { path: PLAN, ...talks(), ...heads(...HEADS) }],
      ["ask count", ask("count")],
      ["file 7", { ...read(PLAN, SIX, 1), ...heads("third"), ...aside("/Ben", "/Ada/list") }],
      [
        "block 3",
        {
          ...read(PLAN, SIX, 2),
          ...talks("file 7", "block 3"),
          places: things(["file 7", "block 3"]),
          answer: 1,
        },
      ],
      ["same start", { ...talks(...readsOf(["Ada"])), ...heads("first", "second") }],
      [
        "try",
        {
          ...talks("file 7", "block 3"),
          places: things(["file 7", "block 3"]),
          ...heads(...HEADS),
          ...aside(),
          buttons: 1,
        },
      ],
    ]),
  ],
  (before, after, k) => ({ before, after, k }),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** What the memory has before the program asks for a path. */
export const MEMORIES = [
  { words: "After /Ada/list", has: SIX },
  { words: "With empty memory", has: [] },
] as const satisfies readonly { readonly words: string; readonly has: readonly Thing[] }[];
export type Memory = (typeof MEMORIES)[number];

/** The last step: the path and the memory that the person chooses. */
export interface Choice {
  readonly path: Path;
  readonly memory: Memory;
}
/** What the last step shows before the first click. */
export const FIRST: Choice = { path: PLAN, memory: MEMORIES[0] };

export function tried({ path, memory }: Choice): Shot {
  const reads = missing(path, memory.has);
  return {
    ...FILM.at(shotOf("try")).after,
    path,
    there: things([...memory.has, ...reads]),
    ...talks(...reads),
    places: things(reads),
    count: reads.length,
  };
}
