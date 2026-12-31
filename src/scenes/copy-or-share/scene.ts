import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type CopyModel, type CopyParams, model } from "./math";
import { ANSWERS, FIRST_RULE } from "./math/draw";
import { FIRST_PROGRAM, shotOf } from "./math/film";
import { RULES, VALUES } from "./math/program";
import { Overlay } from "./overlay";

type CopyBeat = Beat<CopyParams, CopyModel>;
type Caption = CopyBeat["caption"];

/** The picture goes to a shot. The film gives the shot its soft start. */
const go = (duration: number, shot: string, caption: Caption): CopyBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): CopyBeat => ({ duration, caption });
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly CopyBeat[]): readonly CopyBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const code = "Here is a function in a function.";
const uses = "The code uses log two times.";
const ys = "Each call has its own y.";
const x = "But both calls have the same x.";

const types = "Which types do x and y have?";
const arrow = "log takes a Y, and gives an X.";
const box = "Y belongs to log, X belongs to f.";

const oneForAll = "First we try one Y for all uses.";
const int = "1 is an int. So Y is int.";
const text = "“a” is a text. So Y is text, too.";
const noType = "No type is both: an error.";
const runs = "But this program runs well.";

const each = "So each use needs its own types.";
const ask = "What do we copy for each use?";
const reply = ({ guess }: CopyModel): string => {
  const isRight = ANSWERS[guess - 1] === "Only Y";
  return `${guess === 0 ? "Only" : isRight ? "Right, only" : "No, only"} Y. All uses share X.`;
};
const joined = "One Y is int, and the other is text.";
const outer = "There is one x, so there is one X.";

const trim = "Now trim takes the result of log.";
const needs = "trim takes only a text. So X is text.";
const call = "But f gets a 5: an error.";
const right = "That is right: 5 is not a text.";
const all = "What if each use copies X, too?";
const fits = "Now it all fits: no error.";
const crash = "But trim gets the 5, and it crashes.";

const letters = "In TypeScript, you write the letters.";
const letterY = "<Y> is at log: a new Y for each use.";
const letterX = "<X> is at f: one X in all of f.";

const explore = ({ isFirst, fits: isFine, crashes }: CopyModel): string => {
  if (isFirst) {
    return "Change the rule, or the code.";
  }
  if (isFine) {
    return crashes ? "No error. But the program crashes." : "No error, and it runs well.";
  }
  return crashes ? "An error. And it would crash." : "An error. But it runs well.";
};

const direct = (initial: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min: 0, max } }) as const;

/**
 * A function in a function, as rows of code with the types beside them. Each use of the inner function
 * copies the box with its own types. The line to the type of the outer function stays at the same tile.
 */
export const scene = defineScene<CopyParams, CopyModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    rule: direct(RULES.indexOf(FIRST_RULE), RULES.length - 1),
    first: direct(VALUES.indexOf(FIRST_PROGRAM.values[0]), 1),
    second: direct(VALUES.indexOf(FIRST_PROGRAM.values[1]), 1),
    trim: direct(0, 1),
  },
  steps: [
    {
      id: "calls",
      title: "Two calls",
      controls: [],
      beats: [
        rest(3.4, code),
        go(0.6, "uses", uses),
        rest(1.6, uses),
        go(0.6, "own y", ys),
        rest(1.8, ys),
        go(1, "one x", x),
        rest(2.8, x),
      ],
    },
    {
      id: "types",
      title: "The types",
      controls: [],
      beats: [
        go(0.9, "types", types),
        rest(2.6, types),
        go(0.6, "function", arrow),
        rest(2, arrow),
        go(0.6, "box", box),
        rest(2.4, box),
      ],
    },
    {
      id: "share",
      title: "One Y for both uses",
      controls: [],
      beats: [
        go(0.4, "one for all", oneForAll),
        rest(1.8, oneForAll),
        go(1.2, "int", int),
        rest(1.6, int),
        go(1.2, "text", text),
        rest(1.8, text),
        go(0.5, "no type", noType),
        rest(2.8, noType),
        go(0.4, "runs", runs),
        rest(2.6, runs),
      ],
    },
    {
      id: "copy",
      title: "A copy for each use",
      controls: ["guess"],
      beats: [
        ...quiet([go(0.8, "apart", each), rest(1.6, each), go(0.5, "ask", ask)]),
        { ...rest(12, ask), ask: "guess" as const },
        go(1.6, "copy", reply),
        rest(3, reply),
        go(0.6, "joined", joined),
        rest(2, joined),
        go(0.6, "one outer", outer),
        rest(3, outer),
        go(0.6, "answer", outer),
        rest(3, outer),
      ],
    },
    {
      id: "copy-x",
      title: "Copy X, too?",
      controls: [],
      beats: [
        go(0.8, "trim", trim),
        rest(2.6, trim),
        go(1.2, "x is text", needs),
        rest(1.8, needs),
        go(0.5, "call", call),
        go(1.2, "x is int", call),
        go(0.4, "outer fails", call),
        rest(1.6, call),
        rest(2.2, right),
        go(1.6, "copy all", all),
        rest(1.4, all),
        go(1.2, "all fits", fits),
        rest(1.6, fits),
        go(1.6, "crash", crash),
        rest(3, crash),
      ],
    },
    {
      id: "typescript",
      title: "In TypeScript",
      controls: [],
      beats: [
        go(0.4, "ended", letters),
        go(1.2, "letters", letters),
        rest(2.6, letters),
        go(0.5, "letter Y", letterY),
        rest(3.2, letterY),
        go(0.5, "letter X", letterX),
        rest(3.4, letterX),
      ],
    },
    {
      id: "try",
      title: "Your turn",
      controls: ["rule", "first", "second", "trim"],
      beats: [...quiet([go(0.8, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
