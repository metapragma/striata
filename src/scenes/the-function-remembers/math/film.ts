/** The shots of the scene, in order, and the notes at the bottom. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import {
  HOLDS,
  INSIDE,
  linesThatRun,
  MAY_READ,
  NUMBER,
  POINTER,
  type Program,
  READS,
} from "./rules";

/** Two parts for each note: on a phone, each part has its own line. */
export const NOTES = {
  block: ["m is the memory of this block. At the end", "of the block, all of m is freed."],
  star: ["p leads to the box, and *p is the value", "in it. So *p + 1 is 8."],
  type: ["The block's last line gives the result.", "Its type stands under it: number."],
  copy: ["The box is empty now, but nobody", "needs it."],
  pointer: ["q, the result, leads into m. After the", "block, *q would read an empty box."],
  check: ["A check reads only the types, before the", "program runs. Here it finds m."],
  arrow: ["A number goes in, and a number comes out.", "The type says no more than this."],
  silent: ["So the check does not see the pointer,", "and it lets f leave."],
  wrong: ["The call follows the pointer to the box.", "The type did not say that it does."],
  collector: ["With a garbage collector, the box would", "stay. Here, the end of m frees it."],
  effect: ["*p in the code gives the effect. It is a", "part of the type of f, at the arrow."],
  inside: ["The call reads the box while it is there.", "The result is only a number."],
  choice: ["If x > 0, f gives x. If not, it reads the", "box: f(0) would read it."],
  may: ["The check cannot know the inputs of all", "calls. It asks: can a call read m?"],
  copies: ["q = p copies the pointer, and x is the", "result. Nothing here reads the box."],
  holds: ["The line leads to an empty box. That is", "no problem if nobody follows it."],
  rust: ["Rust is stricter: it asks what a function", "holds, so it refuses this one, too."],
} as const satisfies Record<string, readonly [string, string]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The programs of the film. `effects`: the types say what a call may read. */
export const RUNS = {
  number: { program: NUMBER, effects: true },
  pointer: { program: POINTER, effects: true },
  plain: { program: READS, effects: false },
  effect: { program: READS, effects: true },
  inside: { program: INSIDE, effects: true },
  may: { program: MAY_READ, effects: true },
  holds: { program: HOLDS, effects: true },
} as const satisfies Record<string, { readonly program: Program; readonly effects: boolean }>;
export type RunId = keyof typeof RUNS;
export const RUN_IDS = Object.keys(RUNS) as readonly RunId[];

/** All numbers go from 0 to 1, if nothing else is said. */
export interface Shot {
  /** How well each program shows. */
  readonly runs: Readonly<Record<RunId, number>>;
  /** How many lines of each program have run. */
  readonly at: Readonly<Record<RunId, number>>;
  /** How well the effect of the program `effect` shows. */
  readonly named: number;
  readonly own: number;
  readonly asks: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const START: Shot = {
  runs: lit(RUN_IDS, ["number"]),
  at: forAll(RUN_IDS, () => 0),
  named: 0,
  own: 0,
  asks: 0,
  notes: lit(NOTE_IDS, []),
};
const ONCE: Partial<Shot> = { notes: START.notes, asks: 0 };

/** One program is there, and some of its lines have run. The programs before it stay at their last line. */
const run = (id: RunId, lines: number): Partial<Shot> => ({
  runs: lit(RUN_IDS, [id]),
  at: forAll(RUN_IDS, (key) => {
    const { program, effects } = RUNS[key];
    return key === id
      ? lines
      : RUN_IDS.indexOf(key) < RUN_IDS.indexOf(id)
        ? linesThatRun(program, effects)
        : 0;
  }),
});

const SHOTS = shotsFrom<Shot>(START, ONCE, [
  ["start", {}],
  ["made", { ...run("number", 2), ...note("block") }],
  ["given", { ...run("number", 3), ...note("star") }],
  ["typed", note("type")],
  ["left", run("number", 4)],
  ["used", { ...run("number", 5), ...note("copy") }],

  ["pointer", run("pointer", 2)],
  ["leads", { ...run("pointer", 3), ...note("pointer") }],
  ["stays", { ...run("pointer", 4), ...note("check") }],

  ["plain", run("plain", 2)],
  ["remembers", { ...run("plain", 3), ...note("arrow") }],
  ["silent", note("silent")],
  ["ask", { asks: 1 }],
  ["leaves", run("plain", 4)],
  ["wrong", { ...run("plain", 5), ...note("wrong") }],
  ["collector", note("collector")],

  ["effect", run("effect", 3)],
  ["named", { named: 1, ...note("effect") }],
  ["kept", { ...run("effect", 4), ...note("check") }],
  ["inside", run("inside", 3)],
  ["called", { ...run("inside", 4), ...note("inside") }],
  ["repaired", { ...run("inside", 6), ...note("inside") }],

  ["may", { ...run("may", 3), ...note("choice") }],
  ["may stays", { ...run("may", 4), ...note("may") }],
  ["holds", { ...run("holds", 3), ...note("copies") }],
  ["held", { ...run("holds", 5), ...note("holds") }],
  ["rust", note("rust")],

  ["try", { runs: lit(RUN_IDS, []), own: 1 }],
]);

export const FILM = filmOf(SHOTS);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
/** The last shot is the picture of the person. */
export const LAST = FILM.names.length - 1;
