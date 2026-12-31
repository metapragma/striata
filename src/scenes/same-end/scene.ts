import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { CHOICES, type EndModel, type EndParams, model, NONE, shotOf } from "./math";
import { Overlay } from "./overlay";

type EndBeat = Beat<EndParams, EndModel>;
type Caption = EndBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): EndBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): EndBeat => ({ duration, caption });
const quiet = (beats: readonly EndBeat[]): EndBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const part = "A step calculates one part.";
const end = "At the end, no step is left.";
const orders = "All orders come to the same end.";

const question = "Are these two terms equal?";
const way = "Equal: a way connects them.";
const up = "But the steps up never stop.";

const peak = "Below each peak is a way, too.";
const halves = "Now only steps down are left.";
const down = "So going down is enough.";
const stops = "And the check always stops.";

const groups = "Here is a second group of terms.";
const ask = "Does a way connect these two?";
const reply = ({ guess }: EndModel): string => {
  switch (guess) {
    case "yes":
      return "There is none: different ends.";
    case "no":
      return "Right: different ends, no way.";
    case null:
      return "No: they have different ends.";
  }
};
const keeps = "A step never changes the end.";

const rule = "A new rule sets parentheses.";
const change = "Now the end depends on the step.";
const ends = "Equal, but the check says no.";
const lesson = "The check needs one end, not two.";
const types = "Some checkers also use the type.";

const explore = ({ ends: { one, two } }: EndModel): string => {
  if (one === null) {
    return "Click two terms.";
  }
  if (two === null) {
    return "Now click a second term.";
  }
  return one === two ? "The same end: equal." : "Different ends: not equal.";
};

const choice = {
  initial: NONE,
  snap: true,
  control: { kind: "direct", min: NONE, max: CHOICES.length - 1 },
} as const;

/**
 * Terms in rows, with a line for each step of a calculation. Two terms are equal if a way of steps leads
 * from one to the other, up and down. Such a way can be long, but the ways down always stop, and all of
 * them come to the same end.
 */
export const scene = defineScene<EndParams, EndModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Does a way connect these two?",
        min: 1,
        max: 2,
        options: ["Yes", "No"],
      },
    },
    one: choice,
    two: choice,
  },
  steps: [
    {
      id: "steps",
      title: "Steps go down",
      controls: [],
      beats: [
        rest(1.4, part),
        go(1.2, "step", part),
        rest(5, part),
        go(1.8, "end", end),
        rest(3.9, end),
        go(1.8, "orders", orders),
        rest(2.3, orders),
      ],
    },
    {
      id: "equal",
      title: "What equal means",
      controls: [],
      beats: [
        go(1.4, "two", question),
        rest(5, question),
        go(2.4, "way", way),
        rest(5, way),
        go(0.8, "up", up),
        rest(4.1, up),
      ],
    },
    {
      id: "down",
      title: "Only down",
      controls: [],
      beats: [
        go(1.8, "fold", peak),
        rest(5, peak),
        go(1, "between", halves),
        rest(3.7, halves),
        go(1.2, "down", down),
        rest(4.1, down),
        go(0.5, "stops", stops),
        rest(3.2, stops),
      ],
    },
    {
      id: "groups",
      title: "Two groups",
      controls: ["guess"],
      beats: [
        ...quiet([go(1.8, "groups", groups), rest(1.6, groups), go(0.6, "ask", ask)]),
        { ...rest(12, ask), ask: "guess" as const },
        go(2.2, "other", reply),
        rest(2.4, reply),
        ...quiet([go(0.5, "keeps", keeps), rest(3.6, keeps)]),
      ],
    },
    {
      id: "rule",
      title: "One rule too many",
      controls: [],
      beats: [
        go(1.4, "rule", rule),
        rest(4.9, rule),
        go(0.6, "change", change),
        rest(5.2, change),
        go(1.2, "ends", ends),
        rest(4.2, ends),
        go(0.5, "lesson", lesson),
        rest(4.2, lesson),
        go(0.5, "types", types),
        rest(5.2, types),
      ],
    },
    {
      id: "try",
      title: "Your two terms",
      controls: ["one", "two"],
      beats: [...quiet([go(1.4, "try", explore)]), rest(4.8, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
