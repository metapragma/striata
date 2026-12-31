/** The shots of the scene, in order. The time on the CPU is not in a shot: it moves evenly. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { HOLDERS, type Holder } from "./run";

/** The short texts. In the tall form, each of them can have two lines. */
export const NOTES = {
  core: ["The kernel is the core of the operating system."],
  one: ["This is one CPU. With more of them,", "the kernel can run on another one."],
  call: ["To play a sound, it needs the kernel.", "This is a system call."],
  price: ["Here, the kernel needs 2 ms.", "A real one needs much less."],
  error: [
    "This is an interrupt. Some errors, such as a",
    "division by zero, also bring the kernel back.",
  ],
  loop: ["For the CPU, a loop is not an error."],
  none: ["No call, no error, and no device rings."],
  restart: ["On some early systems,", "often only a restart helped."],
  again: ["Here, the kernel sets it again", "each time, before a program runs."],
  hardware: [
    "A timer interrupt: the hardware gives the CPU",
    "to the kernel. A program cannot refuse.",
  ],
  ever: ["In general, the kernel cannot know if", "a loop ends. So it only shares the time."],
  power: ["The CPU refuses. This is an error,", "so the kernel gets the CPU at once."],
  reason: ["The reason is the error, not a loop."],
  most: ["The number says how long", "the kernel is away at most."],
} as const;
type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** 1: the pieces of the run show. 0: they are away, and another run can start. */
  readonly past: number;
  /** 1: the row of the kernel is there. */
  readonly kernel: number;
  /** 1: the scene talks about this holder. */
  readonly light: Readonly<Record<Holder, number>>;
  /** 1: the row of the kernel says that the kernel does not run. */
  readonly away: number;
  /** 1: the picture says how long the kernel is away at most. */
  readonly long: number;
  /** 1: the answers to the question show. */
  readonly who: number;
  /** 1: the person can change the rules. */
  readonly buttons: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const START: Shot = {
  past: 1,
  kernel: 0,
  light: lit(HOLDERS, HOLDERS),
  away: 0,
  long: 0,
  who: 0,
  buttons: 0,
  notes: lit(NOTE_IDS, []),
};
const note = (shown: NoteId) => ({ notes: lit(NOTE_IDS, [shown]) });
const only = (...bright: readonly Holder[]) => ({ light: lit(HOLDERS, bright) });
const ALL = only(...HOLDERS);

export const FILM = filmOf(
  shotsFrom(START, { notes: START.notes }, [
    ["start", {}],
    ["kernel", { kernel: 1, ...note("core") }],
    ["code", {}],
    ["away", { away: 1, ...only("music"), ...note("one") }],

    ["call", { away: 0, ...only("music", "kernel"), ...note("call") }],
    ["picks", { ...ALL, ...note("price") }],
    ["key", note("error")],

    ["again", { past: 0 }],
    ["bug", { past: 1 }],
    ["loop", { ...only("game"), ...note("loop") }],
    ["who", { who: 1, ...note("none") }],
    ["nobody", { who: 0, ...note("none") }],
    ["empty", { away: 1, ...note("none") }],
    ["restart", note("restart")],

    ["once more", { past: 0, away: 0, ...ALL }],
    ["timer", { past: 1, ...note("again") }],
    ["runs", {}],
    ["rings", { long: 1, ...note("hardware") }],
    ["back", note("hardware")],
    ["both run", note("ever")],
    ["third time", { past: 0, long: 0 }],
    ["breaks in", { past: 1 }],
    ["tries", note("power")],
    ["ends", note("reason")],

    ["last time", { past: 0 }],
    ["try", { past: 1, long: 1, buttons: 1, ...note("most") }],
  ]),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
