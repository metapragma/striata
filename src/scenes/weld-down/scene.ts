import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, shotOf, type WeldModel, type WeldParams } from "./math";
import { CHOICES } from "./math/types";
import { Overlay } from "./overlay";

type WeldBeat = Beat<WeldParams, WeldModel>;
type Caption = WeldBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): WeldBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): WeldBeat => ({ duration, caption });
const quiet = (beats: readonly WeldBeat[]): WeldBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const goesIn = "A function: X goes in, Y comes out.";
const unknown = "We do not know these types yet.";
const above = "Another function takes this one.";
const sameY = "That one gives Y, too: the same Y.";

const needs = "Here, a program needs this type.";
const gets = "It gets the function at the left.";
const equal = "So the two types must be equal.";

const tops = "Both are functions, so they join.";
const inputs = "Then their inputs must be equal.";
const results = "And their results must be equal.";
const join = "The inputs are functions: they join.";

const ask = "What type is X now?";
const reply = ({ guess }: WeldModel): string => {
  switch (guess) {
    case "int":
      return "Right: X is Z, Z is Y, Y is int.";
    case "unknown":
    case "function":
      return "No: X is Z, Z is Y, and Y is int.";
    case null:
      return "X is Z, Z is Y, and Y is int.";
  }
};
const all = "All three unknown types are int.";
const same = "Now the two types are the same.";

const other = "Now another type at the right.";
const bool = "Now there is a bool in it.";
const isBool = "The parts join, and Y is bool.";
const isInt = "But Y must be int, too.";
const error = "No type is both: a type error.";

const more = "And one more type at the right.";
const result = "Now its result is a function.";
const isZ = "The parts join, and Y is Z.";
const isFunction = "But Y is a function from Z to Z.";
const ring = "So Z is a part of itself: a ring.";
const endless = "Such a type would never end.";

const again = "Now change the right type.";
const explore = ({ result: end }: WeldModel): string => {
  switch (end.kind) {
    case "conflict":
      return end.words.includes("→")
        ? `Y must be ${end.words.find((word) => word !== "→")} and a function.`
        : `Y must be ${end.words.join(" and ")}: an error.`;
    case "ring":
      return "Z is a part of itself: an error.";
    case "fits": {
      const { X, Y } = end.types;
      if (X === null && Y === null) {
        return "X is Y. Both are still unknown.";
      }
      return `${X === null ? "X is still unknown" : `X is ${X}`}, and ${Y === null ? "Y is still unknown" : `Y is ${Y}`}.`;
    }
  }
};

const choice = (slot: keyof typeof CHOICES) =>
  ({
    initial: 0,
    snap: true,
    control: { kind: "direct", min: 0, max: CHOICES[slot].length - 1 },
  }) as const;

/**
 * What one equation between two types says. Each unknown type is one tile. Equal tiles join into one
 * block, and two functions in one block pull their inputs together, and their results.
 */
export const scene = defineScene<WeldParams, WeldModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "What type is X now?",
        min: 1,
        max: 3,
        options: ["int", "Still not known", "A function"],
      },
    },
    a: choice("a"),
    b: choice("b"),
    c: choice("c"),
  },
  steps: [
    {
      id: "one",
      title: "One type",
      controls: [],
      beats: [
        rest(4.6, goesIn),
        go(0.6, "unknown", unknown),
        rest(3.8, unknown),
        go(1, "above", above),
        rest(1.6, above),
        go(0.6, "one Y", sameY),
        rest(3.8, sameY),
      ],
    },
    {
      id: "two",
      title: "Two types must be equal",
      controls: [],
      beats: [
        go(1, "right", needs),
        rest(4, needs),
        go(0.5, "given", gets),
        rest(1.8, gets),
        go(0.6, "equal", equal),
        rest(3.6, equal),
      ],
    },
    {
      id: "down",
      title: "Down to the parts",
      controls: [],
      beats: [
        go(1.6, "tops", tops),
        rest(2.2, tops),
        go(0.6, "equal inputs", inputs),
        rest(1.8, inputs),
        go(0.6, "equal results", results),
        rest(1.8, results),
        go(1, "inputs", join),
        rest(1.8, join),
      ],
    },
    {
      id: "ask",
      title: "What is X?",
      controls: ["guess"],
      beats: [
        ...quiet([rest(0.4, ask)]),
        { ...rest(12, ask), ask: "guess" as const },
        go(0.7, "inner inputs", reply),
        rest(0.5, reply),
        go(0.7, "inner results", reply),
        rest(0.7, reply),
        go(0.8, "X", reply),
        go(0.8, "Y", reply),
        go(0.8, "int", reply),
        rest(0.3, reply),
        ...quiet([go(0.8, "answer", all), rest(1.6, all), go(0.5, "name", same), rest(3.2, same)]),
      ],
    },
    {
      id: "error",
      title: "No type fits",
      controls: [],
      beats: [
        go(2.1, "apart", other),
        go(0.8, "bool", bool),
        rest(1.4, bool),
        go(2.4, "Y is bool", isBool),
        rest(0.8, isBool),
        go(0.5, "Y and int", isInt),
        rest(0.9, isInt),
        go(0.8, "Y is int", isInt),
        rest(0.6, isInt),
        go(0.5, "no type", error),
        rest(3, error),
      ],
    },
    {
      id: "ring",
      title: "A type in itself",
      controls: [],
      beats: [
        go(2.1, "apart again", more),
        go(0.8, "result", result),
        rest(1.4, result),
        go(2.4, "Y is Z", isZ),
        rest(0.8, isZ),
        go(0.5, "Y and a function", isFunction),
        rest(1.1, isFunction),
        go(0.8, "Y is a function", isFunction),
        rest(0.6, isFunction),
        go(0.6, "ring", ring),
        rest(2, ring),
        go(0.5, "endless", endless),
        rest(3.4, endless),
        go(0.5, "refused", endless),
        rest(1.8, endless),
      ],
    },
    {
      id: "try",
      title: "Change the type",
      controls: ["a", "b", "c"],
      beats: [
        ...quiet([
          go(1.7, "apart for you", again),
          go(0.8, "first again", again),
          go(1.6, "try", again),
        ]),
        rest(6, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
