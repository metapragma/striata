/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmWith, forAll, lit, shotsFrom } from "../../../math/film";
import { BOXES, type Box, type End, endsOf, type Moves, PROGRAMS, type Program } from "./plugs";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  more: ["Plug 0 is for input,", "and plug 2 is for errors."],
  fork: ["Unix calls this step fork."],
  exec: ["Unix calls this step exec."],
  again: ["Both commands then run from the start.", "Each copy starts with the line of the shell."],
  ran: ["Both commands ran from the start.", "Each copy started with the line of the shell."],
  both: ["Here each copy adds at the end, as with >>.", "With >, only Bye stays in the file."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** What the shell reads. A copy has the same words until it changes. */
export type Command = "your commands" | "hello" | "hello > note.txt" | "bye";

/** The state of the picture at a moment of rest. Most numbers go from 0 to 1. */
export interface Shot {
  readonly reads: Command;
  readonly there: Readonly<Record<Box, number>>;
  /** 0: the copy still runs the program of the shell. 1: it has become its own program. */
  readonly changed: Readonly<Record<Program, number>>;
  /** Where each line leads. 0: to the screen. 1: to the file. */
  readonly ends: Readonly<Record<Box, number>>;
  /** Where each word is. Null: nobody has written it. */
  readonly wrote: Readonly<Record<Program, End | null>>;
  /** What the caption talks about. */
  readonly bright: Readonly<Record<Box, number>>;
  readonly lines: Readonly<Record<Box, number>>;
  readonly file: number;
  /** 1: there is room for two copies at the same time. */
  readonly room: number;
  /** 1: the words are the answer. */
  readonly answer: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  readonly ask: number;
  /** 1: a person can click the plugs. */
  readonly buttons: number;
}

/** The picture between two shots: how far it is from the first one to the second one, from 0 to 1. */
export interface Moment {
  readonly before: Shot;
  readonly after: Shot;
  readonly k: number;
}

const bright = (...all: readonly Box[]) => ({ bright: lit(BOXES, all) });
const lines = (...all: readonly Box[]) => ({ lines: lit(BOXES, all) });
const there = (...all: readonly Box[]) => ({ there: lit(BOXES, all) });
const note = (...all: readonly NoteId[]) => ({ notes: lit(NOTE_IDS, all) });
const changed = (...all: readonly Program[]) => ({ changed: lit(PROGRAMS, all) });
const toEnds = (ends: Readonly<Record<Box, End>>) => ({
  ends: forAll(BOXES, (box) => (ends[box] === "file" ? 1 : 0)),
});
const moved = (...all: readonly Box[]) =>
  toEnds(endsOf(forAll(BOXES, (box) => all.includes(box)) as Moves));
const wrote = (words: Partial<Shot["wrote"]>) => ({
  wrote: { hello: null, bye: null, ...words },
});

const START: Shot = {
  reads: "your commands",
  ...there("shell"),
  ...changed(),
  ...moved(),
  ...wrote({}),
  ...bright(),
  ...lines(),
  file: 0,
  room: 0,
  answer: 0,
  ...note(),
  ask: 0,
  buttons: 0,
};
/** The lights, the notes and the question are there for one shot only. */
const ONCE = { ...bright(), ...lines(), notes: START.notes, ask: 0, answer: 0 };
const ONE_COPY = there("shell", "hello");
/** The start of a command: only the shell is there, and nothing is written. */
const AGAIN = { ...there("shell"), ...changed(), ...moved(), ...wrote({}) };

export const FILM = filmWith<Shot, Moment>(
  shotsFrom<Shot>(START, ONCE, [
    ["start", { ...bright("shell") }],
    ["plug", { ...bright("shell"), ...lines("shell"), ...note("more") }],
    ["type", { ...bright("shell"), reads: "hello" }],
    ["copy", { ...ONE_COPY, ...bright("hello"), ...note("fork") }],
    ["same line", { ...bright("hello"), ...lines("shell", "hello") }],
    ["change", { ...changed("hello"), ...bright("hello"), ...note("exec") }],
    ["line stays", { ...bright("hello"), ...lines("hello") }],
    ["write", { ...wrote({ hello: "screen" }), ...bright("hello"), ...lines("hello") }],
    ["end", { ...there("shell"), ...changed(), ...bright("shell"), reads: "your commands" }],

    ["file", { ...AGAIN, ...bright("shell"), reads: "hello > note.txt", file: 1 }],
    ["file copy", { ...ONE_COPY, ...bright("hello") }],
    ["ask", { ask: 1 }],
    ["move", { ...moved("hello"), ...bright("hello"), ...lines("hello") }],
    ["file change", { ...changed("hello"), ...bright("hello") }],
    ["file line stays", { ...bright("hello"), ...lines("hello") }],
    [
      "file write",
      { ...wrote({ hello: "file" }), ...bright("hello"), ...lines("hello"), answer: 1 },
    ],

    ["early", { ...AGAIN, ...bright("shell") }],
    ["early move", { ...moved("shell"), ...bright("shell"), ...lines("shell") }],
    ["early copy", { ...ONE_COPY, ...bright("hello"), ...lines("hello") }],
    ["early write", { ...changed("hello"), ...wrote({ hello: "file" }), ...bright("hello") }],
    ["bye", { ...there("shell"), ...changed(), ...bright("shell"), reads: "bye" }],
    ["bye copy", { ...there("shell", "bye"), ...bright("bye"), ...lines("bye") }],
    [
      "bye write",
      { ...changed("bye"), ...wrote({ hello: "file", bye: "file" }), ...bright("bye") },
    ],

    ["back", { ...AGAIN, ...bright("shell"), ...lines("shell"), reads: "hello > note.txt" }],
    ["only the copy", { ...ONE_COPY, ...moved("hello"), ...bright("hello"), ...lines("hello") }],
    [
      "right",
      { ...changed("hello"), ...wrote({ hello: "file" }), ...bright("hello"), ...lines("hello") },
    ],
    [
      "two",
      {
        reads: "bye",
        ...there(...BOXES),
        ...changed(...PROGRAMS),
        ...wrote({ hello: "file", bye: "screen" }),
        ...lines("bye"),
        ...bright("bye"),
        room: 1,
      },
    ],
    [
      "try",
      {
        reads: "your commands",
        ...lines(...BOXES),
        ...bright(...BOXES),
        ...note("again"),
        answer: 1,
        buttons: 1,
      },
    ],
  ]),
  (before, after, k) => ({ before, after, k }),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** Who moves its line in the last step before the first click. */
export const FIRST: Moves = { shell: false, hello: true, bye: false };

/** The last step. A click on a plug changes who moves its line. */
export function tried(moves: Moves): Shot {
  const ends = endsOf(moves);
  return {
    ...FILM.at(shotOf("try")).after,
    ...toEnds(ends),
    ...wrote({ hello: ends.hello, bye: ends.bye }),
    ...note(moves.hello && moves.bye && !moves.shell ? "both" : "ran"),
  };
}
