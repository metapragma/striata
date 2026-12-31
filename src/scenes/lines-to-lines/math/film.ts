/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import { LISTS, oneOf, SPLITS, STEPS, type StepId, twoOf } from "./queue";

export const BUTTONS = ["add x", "add y", "first", "take"] as const;
export type ButtonId = (typeof BUTTONS)[number];

/** The short texts below the picture, each in two parts. */
export const NOTES = {
  once: ["Each job is in the queue one time at most.", "The button “first” shows the first job."],
  endless: ["There are endless runs,", "so nobody can test them all."],
  bar: ["Left of the bar is the front list.", "Right of it is the back list."],
  turn: ["Is the front list empty?", "Then “take” moves all jobs to it."],
  choice: ["We choose these lines.", "The next step checks them."],
  partners: ["The lines need not be one to one.", "But they must pass the check that follows."],
  stays: ["Is the job there already?", "Then the line stays where it is."],
  answers: ["The small words at the states", "are the answers of “first”."],
  more: ["With more jobs there are more states,", "but the check is the same."],
  runs: ["Each run starts on a line and stays on lines.", "So both modules always say the same."],
  wrong: ["If the front list is empty,", "it only removes the last job of the back."],
  check: ["So the check of the lines finds the error", "without a long run."],
  proof: ["In another case, other lines could work.", "Here the answers y and x are the proof."],
  open: ["The module with one list has no front list.", "So the user sees a difference at once."],
  hidden: ["If the check with lines passes, all answers", "stay the same. The time can change."],
  own: ["Press the buttons.", "Then change to the wrong “take”."],
} as const satisfies Record<string, readonly string[]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export const ONES = LISTS.map((_, i) => i);
export const TWOS = SPLITS.map((_, i) => i);

/** All numbers go from 0 to 1. Only the steps of all lines go to 2. */
export interface Shot {
  /** The state of each module now: 1 at one state, 0 at the others. */
  readonly one: Readonly<Record<number, number>>;
  readonly two: Readonly<Record<number, number>>;
  /** What is inside shows: the state of each module now. */
  readonly inside: number;
  /** All states and all lines show. */
  readonly all: number;
  /** The line between the two states of now, and how open it is in its middle: they are not joined. */
  readonly pair: number;
  readonly broken: number;
  /** The states with two lists whose lines are bright. */
  readonly bright: Readonly<Record<number, number>>;
  /** One step for all lines at the same time. 1: the lines are at their ends. 2: they are away. */
  readonly steps: Readonly<Record<StepId, number>>;
  readonly pressed: Readonly<Record<ButtonId, number>>;
  /** The user sees the first job, or the front list. */
  readonly asked: number;
  readonly askedFront: number;
  /** The same for all states. */
  readonly reads: number;
  readonly fronts: number;
  /** The lines are the answer. */
  readonly answer: number;
  /** The switch between the right take and the wrong one, and its place. */
  readonly choice: number;
  readonly wrong: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person presses the buttons. */
  readonly free: number;
}

/** The states of now: the one list, and the two lists. */
const now = (list: string, lists: string) => ({
  one: lit(ONES, [oneOf(list)]),
  two: lit(TWOS, [twoOf(lists)]),
});
const nowhere = { one: lit(ONES, []), two: lit(TWOS, []) };
const press = (button: ButtonId) => ({ pressed: lit(BUTTONS, [button]) });
const bright = (...lists: readonly string[]) => ({ bright: lit(TWOS, lists.map(twoOf)) });
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
/** One step starts from all lines, and the ones before it are away. */
const step = (id: StepId) => ({
  steps: forAll(STEPS, (other) => {
    const order = STEPS.indexOf(other) - STEPS.indexOf(id);
    return order < 0 ? 2 : order === 0 ? 1 : 0;
  }),
});
const stepsAway = (last: StepId) => ({
  steps: forAll(STEPS, (other) => (STEPS.indexOf(other) <= STEPS.indexOf(last) ? 2 : 0)),
});

const START: Shot = {
  ...now("", "|"),
  inside: 0,
  all: 0,
  pair: 0,
  broken: 0,
  ...bright(),
  steps: forAll(STEPS, () => 0),
  pressed: lit(BUTTONS, []),
  asked: 0,
  askedFront: 0,
  reads: 0,
  fronts: 0,
  answer: 0,
  choice: 0,
  wrong: 0,
  notes: forAll(NOTE_IDS, () => 0),
  free: 0,
};

export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(
    START,
    { notes: lit(NOTE_IDS, []), pressed: lit(BUTTONS, []), asked: 0, askedFront: 0 },
    [
      ["modules", {}],
      ["add x", { ...now("x", "|x"), ...press("add x"), ...note("once") }],
      ["add y", { ...now("xy", "|xy"), ...press("add y"), ...note("once") }],
      ["both x", { asked: 1, ...press("first") }],
      ["take x", { ...now("y", "y|"), ...press("take") }],
      ["both y", { asked: 1, ...press("first") }],
      ["endless", note("endless")],

      ["inside", { ...now("yx", "y|x"), ...press("add x"), inside: 1 }],
      ["bar", note("bar")],
      ["from front", { ...now("x", "|x"), ...press("take") }],
      ["to back", { ...now("xy", "|xy"), ...press("add y") }],
      ["turned", { ...now("xy", "xy|"), ...press("take"), ...note("turn") }],
      ["took", { ...now("y", "y|"), ...press("take"), ...note("turn") }],

      ["lines", { ...nowhere, all: 1, ...note("choice") }],
      ["partners", { ...bright("xy|", "x|y", "|xy"), ...note("partners") }],

      ["start", { ...now("", "|"), ...bright(), pair: 1 }],
      ["press add x", { ...nowhere, ...press("add x") }],
      ["all add x", { ...step("add x"), ...press("add x"), ...note("stays") }],
      ["press add y", { ...stepsAway("add x"), ...press("add y") }],
      ["all add y", { ...step("add y"), ...press("add y") }],
      ["press take", { ...stepsAway("add y"), ...press("take") }],
      ["all take", { ...step("take"), ...press("take") }],
      ["reads", { ...stepsAway("take"), reads: 1, ...press("first"), ...note("answers") }],
      ["answer", { reads: 1, answer: 1, ...note("runs") }],
      ["more jobs", note("more")],

      ["wrong", { ...now("", "|"), reads: 0, answer: 0, choice: 1, wrong: 1, ...note("wrong") }],
      ["ask", note("wrong")],
      ["wrong add x", { ...now("x", "|x"), ...press("add x") }],
      ["wrong add y", { ...now("xy", "|xy"), ...press("add y") }],
      ["breaks", { ...now("y", "|x"), broken: 1, ...press("take") }],
      ["seen", { asked: 1, ...press("first") }],
      ["press wrong", { ...nowhere, broken: 0, ...press("take") }],
      ["all wrong", { ...step("wrong take"), ...press("take"), ...note("check") }],
      ["no proof", note("proof")],

      [
        "public",
        {
          ...now("xy", "x|y"),
          ...stepsAway("wrong take"),
          choice: 0,
          wrong: 0,
          askedFront: 1,
          fronts: 1,
          ...note("open"),
        },
      ],
      ["private", { fronts: 0, answer: 1, ...note("hidden") }],

      ["back", { ...now("xy", "|xy"), answer: 0, choice: 1 }],
      ["try", { free: 1, ...note("own") }],
    ],
  ),
  (before, after, k) => ({
    ...mixAll(before, after, k),
    free: k < 1 ? before.free : after.free,
  }),
);
