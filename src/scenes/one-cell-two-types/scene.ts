import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type CellModel, type CellParams, model } from "./math";
import { ANSWERS, FIRST_RULE } from "./math/draw";
import { shotOf } from "./math/film";
import { FIRST_PROGRAM, RULES, VALUES } from "./math/program";
import { Overlay } from "./overlay";

type CellBeat = Beat<CellParams, CellModel>;
type Caption = CellBeat["caption"];

/** The picture goes to a shot. The film gives the shot its soft start. */
const go = (duration: number, shot: string, caption: Caption): CellBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): CellBeat => ({ duration, caption });
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly CellBeat[]): readonly CellBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const list = "Line 1 makes an empty list.";
const x = "It is empty, so any type X fits.";
const second = "Line 2 puts in a 5: an int.";
const third = "Line 3 needs texts for trim.";

const copy = "First try: each use copies X.";
const joined = "One copy is int, and one is text.";
const fits = "It all fits. Now the program runs.";
const enter = "Line 2 puts the 5 into the list.";
const ask = "What does line 3 find?";
const reply = ({ guess }: CellModel): string => {
  const isRight = ANSWERS[guess - 1] === "The 5";
  return `${guess === 0 ? "The" : isRight ? "Right: the" : "No: the"} 5. There is only one list.`;
};
const leave = "Line 3 takes the 5 as a text.";
const crash = "trim cannot take a 5: a crash.";
const twoTypes = "Two types, but only one list.";

const maker = "Now line 1 is a function.";
const ownLists = "Each call makes a new list.";
const ownEnter = "The 5 goes into the list of line 2.";
const ownFind = "Line 3 finds an empty list.";
const safe = "So here, the copies are safe.";

const again = "Line 1 is one list again.";
const oneList = "Second try: one X for the one list.";
const error = "X cannot be int and text: an error.";
const before = "The error comes before the run.";
const choose = "When does a compiler copy X?";
const rule = "Only line 1 decides that.";
const reads = "Here, no line puts in a value.";
const refused = "It is safe, but the rule refuses it.";

const explore = ({ isFirst, fits: isFine, crashes }: CellModel): string => {
  if (isFirst) {
    return "Change line 1, the 5, or the rule.";
  }
  if (isFine) {
    return crashes ? "It fits, but the program crashes." : "It fits, and the program runs well.";
  }
  return crashes ? "A type error: it would crash." : "Too strict: a function may copy.";
};

const direct = (initial: number) =>
  ({ initial, snap: true, control: { kind: "direct", min: 0, max: 1 } }) as const;

/**
 * Three lines of code, with the type and the list of each line beside it. One thing for all lines is one high
 * tile. A high list must have only one type beside it.
 */
export const scene = defineScene<CellParams, CellModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    function: direct(FIRST_PROGRAM.isFunction ? 1 : 0),
    value: direct(VALUES.indexOf(FIRST_PROGRAM.value)),
    rule: direct(RULES.indexOf(FIRST_RULE)),
  },
  steps: [
    {
      id: "program",
      title: "One list, two uses",
      controls: [],
      beats: [
        rest(2.4, list),
        go(0.8, "x", x),
        rest(2.8, x),
        go(0.8, "line 2", second),
        rest(2, second),
        go(0.8, "line 3", third),
        rest(3, third),
      ],
    },
    {
      id: "copy",
      title: "A type for each use",
      controls: ["guess"],
      beats: [
        ...quiet([
          go(1.4, "copy", copy),
          go(0.6, "joined", copy),
          rest(2.2, copy),
          rest(2.8, joined),
          go(0.4, "fits", fits),
          rest(1.8, fits),
          go(0.7, "reach", enter),
          go(1.4, "enter", enter),
          rest(1.2, enter),
          go(0.6, "ask", ask),
        ]),
        { ...rest(12, ask), ask: "guess" as const },
        go(1, "find", reply),
        rest(2.4, reply),
        go(1.6, "leave", leave),
        rest(2.2, leave),
        go(0.5, "crash", crash),
        rest(2.2, crash),
        go(0.4, "two types", twoTypes),
        rest(1.6, twoTypes),
        go(0.6, "answer", twoTypes),
        rest(3, twoTypes),
      ],
    },
    {
      id: "function",
      title: "A list for each use",
      controls: [],
      beats: [
        go(0.4, "ended", maker),
        go(1, "function", maker),
        rest(1.8, maker),
        go(0.9, "own lists", ownLists),
        rest(1.6, ownLists),
        go(1.4, "own enter", ownEnter),
        rest(1.4, ownEnter),
        go(0.5, "own find", ownFind),
        rest(2, ownFind),
        go(0.5, "safe", safe),
        rest(2.4, safe),
      ],
    },
    {
      id: "one-type",
      title: "One type for one list",
      controls: [],
      beats: [
        go(1, "one list", again),
        rest(1.2, again),
        go(1, "back", oneList),
        go(1, "one type", oneList),
        rest(1.4, oneList),
        go(0.5, "error", error),
        rest(2.4, error),
        go(0.5, "before", before),
        rest(3.4, before),
      ],
    },
    {
      id: "rule",
      title: "The rule of the compiler",
      controls: [],
      beats: [
        go(0.4, "choose", choose),
        rest(1.8, choose),
        go(0.6, "rule", rule),
        rest(3.8, rule),
        go(0.8, "reads", reads),
        rest(2.4, reads),
        go(0.5, "refused", refused),
        rest(3, refused),
      ],
    },
    {
      id: "try",
      title: "Your turn",
      controls: ["function", "value", "rule"],
      beats: [...quiet([go(0.6, "again", explore), go(0.4, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
