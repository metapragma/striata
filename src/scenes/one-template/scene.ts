import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, NONE, shotOf, type TemplateModel, type TemplateParams } from "./math";
import { PAIRS } from "./math/types";
import { Overlay } from "./overlay";

type TemplateBeat = Beat<TemplateParams, TemplateModel>;
type Caption = TemplateBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): TemplateBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): TemplateBeat => ({ duration, caption });
const quiet = (beats: readonly TemplateBeat[]): TemplateBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const takes = "This function takes an int.";
const gives = "And it gives back a bool.";
const tiles = "Each tile is the type of a function.";

const find = "A compiler must find the type of f.";
const read = "It has read nothing: all types fit.";
const holes = "So the answer is a type with holes.";

const plus = "The first line is x + 1.";
const int = "So an int must go in.";
const truth = "Now f only returns true.";
const bool = "So a bool must come out.";
const two = "Now f has both of these lines.";
const left = "So one type is left.";

const same = "Now f only returns x.";
const equal = "So the two types must be the same.";
const now = "Now it also has the line x + 1.";
const ask = "How many types fit both lines?";
const reply = ({ guess }: TemplateModel): string => {
  switch (guess) {
    case "one":
      return "Right: an int in, and an int out.";
    case "none":
    case "endless":
      return "No, one: an int in, and an int out.";
    case null:
      return "One: an int in, and an int out.";
  }
};

const also = "Now it also returns true.";
const error = "No tile is left: a type error.";

const mix = "Can only these two types fit?";
const both = "One type for both needs two holes.";
const other = "Then all the others fit, too.";
const never = "So an answer is never such a mix.";
const all = "One type with holes is enough.";

const a = (type: string): string => (type === "int" ? "an int" : `a ${type}`);
const explore = ({ lines, template, picked }: TemplateModel): string => {
  if (picked !== null) {
    const { input, result, wrong } = picked;
    switch (wrong) {
      case "add":
        return `x + 1 needs an int, not ${a(input)}.`;
      case "truth":
        return `It returns a bool, not ${a(result)}.`;
      case "same":
        return `return x gives ${a(input)}, not ${a(result)}.`;
      case null:
        break;
    }
    const filled = [
      ...(template?.input === "X" ? [`X is ${input}`] : []),
      ...(template?.result === "Y" ? [`Y is ${result}`] : []),
    ];
    return filled.length === 0 ? "It fits: no hole is left." : `It fits: ${filled.join(", ")}.`;
  }
  if (template === null) {
    return "No type fits all three lines.";
  }
  if (lines.length === 0) {
    return "Choose lines, or click a tile.";
  }
  if (template.input === "X" && template.result === "X") {
    return "All types with two equal halves fit.";
  }
  return template.input === "X" || template.result === "Y"
    ? "One half is known, one is open."
    : "One type is left.";
};

const direct = (initial: number, min: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min, max } }) as const;

/**
 * One type for all that fit. The table has the types of a function with one input. Each line of the
 * code takes some of them away, and the types that are left always come from one type with holes.
 */
export const scene = defineScene<TemplateParams, TemplateModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "How many types fit both lines?",
        min: 1,
        max: 3,
        options: ["None", "One", "Endlessly many"],
      },
    },
    add: direct(0, 0, 1),
    truth: direct(0, 0, 1),
    same: direct(0, 0, 1),
    picked: direct(NONE, NONE, PAIRS.length - 1),
  },
  steps: [
    {
      id: "type",
      title: "The type of a function",
      controls: [],
      beats: [
        rest(2.4, takes),
        go(0.8, "result", gives),
        rest(3, gives),
        go(2, "tiles", tiles),
        rest(3.4, tiles),
      ],
    },
    {
      id: "holes",
      title: "Two holes",
      controls: [],
      beats: [
        go(0.8, "code", find),
        rest(1.8, find),
        rest(2.6, read),
        go(0.8, "holes", holes),
        rest(3.6, holes),
      ],
    },
    {
      id: "fill",
      title: "A line fills a hole",
      controls: [],
      beats: [
        go(0.7, "add line", plus),
        rest(1.3, plus),
        go(1, "add", int),
        rest(3, int),
        go(1, "truth line", truth),
        rest(1.3, truth),
        go(1, "truth", bool),
        rest(2.4, bool),
        go(0.8, "both lines", two),
        rest(1.4, two),
        go(1, "both", left),
        rest(2.8, left),
      ],
    },
    {
      id: "same",
      title: "One hole, two places",
      controls: ["guess"],
      beats: [
        ...quiet([
          go(1, "same line", same),
          rest(1.3, same),
          go(1, "same", equal),
          rest(3.4, equal),
          go(0.8, "ask", now),
          rest(1.4, now),
          rest(0.4, ask),
        ]),
        { ...rest(12, ask), ask: "guess" as const },
        go(1, "one", reply),
        rest(3, reply),
      ],
    },
    {
      id: "error",
      title: "No type fits",
      controls: [],
      beats: [go(0.8, "all lines", also), rest(2, also), go(1, "none", error), rest(3.2, error)],
    },
    {
      id: "mix",
      title: "Never a mix",
      controls: [],
      beats: [
        go(1, "mix", mix),
        rest(2.4, mix),
        go(0.8, "holes again", both),
        rest(3.4, both),
        go(1, "other", other),
        rest(1.8, other),
        go(0.5, "never", never),
        rest(3, never),
        go(1, "proved", all),
        rest(4, all),
      ],
    },
    {
      id: "try",
      title: "Write your own function",
      controls: ["add", "truth", "same", "picked"],
      beats: [
        ...quiet([go(1.2, "back", explore), rest(0.4, explore), go(0.4, "try", explore)]),
        rest(4.8, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
