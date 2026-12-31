/** The shots of the scene, in order, and the notes. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { CALLS, ENDS, endOf, FILE, type Program, type Run, runOf, UNUSED } from "./program";

/** Two parts for each note: on a phone, each part has its own line. */
export const NOTES = {
  time: ["A bar is a box in memory.", "The way down is time, line after line."],
  memory: ["If we free a box, its memory", "can hold another box."],
  choice: ["Here, the first print(a) is the last.", "There, another print(a) comes after it."],
  dark: ["Where a bar is dark, its name", "has no box any more."],
  same: ["The line is the same, so it does", "the same thing in both programs."],
  refused: ["A type system is a check that reads", "all lines before the program runs."],
  counted: ["2 boxes come and 2 boxes go. While it", "runs, nobody looks at the later lines."],
  unused: ["In Rust, this is allowed: the compiler", "adds the line that frees b."],
  moved: ["The box goes from a to f. So", "the name a has no box any more."],
  text: ["The code has one print(a),", "but two calls would run it two times."],
  names: ["The file has two uses,", "and each name has one."],
  closed: ["So nobody can write", "into a file that is closed."],
  lent: ["In Rust, a line can also borrow a box:", "it uses the box, and the name keeps it."],
} as const satisfies Record<string, readonly [string, string]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The numbers that say how many boxes stay. */
export const COUNTS = [0, 1, 2] as const;

/** A program at a moment. All parts are numbers, so a picture can be between two moments. */
export interface Moment extends Run {
  /** How many lines are done. */
  readonly time: number;
  /** How well each line shows. */
  readonly shown: readonly number[];
}
/** A program at a moment. `keeps`: the lines that only read. `hides`: the lines that nobody sees yet. */
export const momentOf = (
  program: Program,
  time: number,
  {
    keeps = [],
    hides = [],
  }: { readonly keeps?: readonly number[]; readonly hides?: readonly number[] } = {},
): Moment => ({
  ...runOf(program, keeps),
  time,
  shown: program.lines.map((line, i) => (line === null || hides.includes(i + 1) ? 0 : 1)),
});

/** All numbers go from 0 to 1, if nothing else is said. */
export interface Shot {
  /** The program of the first steps, and the same start with another end. */
  readonly left: Moment;
  readonly right: Moment;
  /** How well each program shows. */
  readonly once: number;
  readonly again: number;
  readonly calls: number;
  readonly file: number;
  readonly own: number;
  /** 0: one program is alone. 1: both ends stand side by side. */
  readonly pair: number;
  /** A cover lies on the later lines. */
  readonly cover: number;
  /** The words of the type system above the two ends, and above the function. */
  readonly judged: number;
  readonly unusedJudged: number;
  readonly callsJudged: number;
  readonly callsAt: Moment;
  readonly fileAt: Moment;
  readonly asks: number;
  /** How many boxes stay. */
  readonly counts: Readonly<Record<(typeof COUNTS)[number], number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
}

/** The lines after the question. */
const LATER = [4, 5];
/** The line of the question. */
export const ASKED = 3;
const left = (time: number) => momentOf(ENDS.once, time, { hides: LATER });
const done = {
  left: momentOf(ENDS.once, endOf(ENDS.once)),
  right: momentOf(ENDS.again, endOf(ENDS.again)),
};
const calls = (time: number) => ({ callsAt: momentOf(CALLS, time) });
const file = (time: number) => ({ fileAt: momentOf(FILE, time) });
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const count = (boxes: (typeof COUNTS)[number]) => ({ counts: lit(COUNTS, [boxes]) });

const START: Shot = {
  left: left(0),
  right: momentOf(ENDS.again, ASKED),
  once: 1,
  again: 0,
  calls: 0,
  file: 0,
  own: 0,
  pair: 0,
  cover: 1,
  judged: 0,
  unusedJudged: 0,
  callsJudged: 0,
  ...calls(0),
  ...file(0),
  asks: 0,
  counts: lit(COUNTS, []),
  notes: lit(NOTE_IDS, []),
};
const ONCE: Partial<Shot> = { notes: START.notes, asks: 0, counts: START.counts };

const SHOTS = shotsFrom<Shot>(START, ONCE, [
  ["start", {}],
  ["line 1", { left: left(1) }],
  ["line 2", { left: left(2), ...note("time") }],
  ["line 3", { left: left(ASKED), ...note("time") }],

  ["ask", { asks: 1, ...note("memory") }],
  ["ends", { left: momentOf(ENDS.once, ASKED), again: 1, pair: 1, cover: 0 }],
  ["choice", note("choice")],
  ["free", { ...done, ...note("dark") }],
  [
    "keep",
    {
      left: momentOf(ENDS.once, endOf(ENDS.once), { keeps: [ASKED] }),
      right: momentOf(ENDS.again, endOf(ENDS.again), { keeps: [ASKED] }),
      ...note("same"),
    },
  ],

  ["rule", { ...done, judged: 1, ...note("refused") }],
  ["one use", { again: 0, pair: 0, judged: 0 }],
  ["frees", { ...count(0), ...note("counted") }],
  [
    "unused",
    {
      left: momentOf(UNUSED, endOf(UNUSED)),
      unusedJudged: 1,
      ...count(1),
      ...note("unused"),
    },
  ],

  ["function", { once: 0, unusedJudged: 0, calls: 1, ...calls(1) }],
  ["holds", { ...calls(2), ...note("moved") }],
  ["call", calls(3)],
  ["second call", { ...calls(endOf(CALLS)), ...note("text") }],
  ["one call", { callsJudged: 1 }],

  ["open", { calls: 0, file: 1, ...file(1) }],
  ["write", { ...file(2), ...note("names") }],
  ["close", { ...file(endOf(FILE)), ...note("closed") }],
  ["lent", note("lent")],

  ["try", { file: 0, own: 1 }],
]);

export const FILM = filmOf(SHOTS);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
/** The last shot is the picture of the person. */
export const LAST = FILM.names.length - 1;
