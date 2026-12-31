import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, shotOf, type WiresModel, type WiresParams } from "./math";
import { CHOICES } from "./math/wires";
import { Overlay } from "./overlay";

type WiresBeat = Beat<WiresParams, WiresModel>;
type Caption = WiresBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): WiresBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): WiresBeat => ({ duration, caption });
const quiet = (beats: readonly WiresBeat[]): WiresBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const two = "This function takes two values.";
const type = "Both have the type T: any type.";
const places = "It must return two values, too.";
const blind = "But it does not know what T is.";

const where = "Where can a result come from?";
const take = "It cannot make a T, only take one.";
const wires = "So each result has a wire back.";
const swap = "This function swaps the values.";

const either = "Each result can take either input.";
const four = "So there are only four functions.";
const test = "For 1 and 2, no two are the same.";
const which = "So one test says which one it is.";

const closed = "Here is one of the four. Which one?";
const small = "For 1 and 2, it gives 2 and 2.";
const ask = "What does it give for 9 and 3?";
const reply = ({ guess }: WiresModel): string => {
  switch (guess) {
    case "second":
      return "Right: it always takes the second.";
    case "larger":
    case "unknown":
      return "No: it always takes the second.";
    case null:
      return "It always takes the second.";
  }
};
const size = "It cannot see that 9 is larger.";
const animals = "For cat and dog: dog and dog.";

const int = "This one is only for numbers.";
const same = "For 1 and 2, it also gives 2 and 2.";
const compare = "But it can compare 9 and 3.";
const change = "So its wires change with the values.";
const more = "So here, one test is not enough.";

const one = "Now only one T goes in.";
const only = "Then only this T can come out.";
const back = "So it must give the key back.";
const name = "The type alone tells us this.";
const limit = "In Java, it can look at the value.";

const connect = "Now change the wires.";
const explore = ({ values, results }: WiresModel): string =>
  values[0] === values[1]
    ? `All four give ${results.join(" and ")}.`
    : `For ${values.join(" and ")}: ${results.join(" and ")}.`;

const input = {
  initial: 0,
  snap: true,
  control: { kind: "direct", min: 0, max: 1 },
} as const;

/**
 * What a function can do with values that it does not know. Each result has one wire back to an
 * input. The wires are the same for all values, so one test tells which function it is.
 */
export const scene = defineScene<WiresParams, WiresModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "What does it give for 9 and 3?",
        min: 1,
        max: 3,
        options: ["9 and 9", "3 and 3", "Nobody can know"],
      },
    },
    upper: input,
    lower: input,
    values: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: CHOICES.length - 1 },
    },
  },
  steps: [
    {
      id: "generic",
      title: "A function for any type",
      controls: [],
      beats: [
        rest(2.6, two),
        go(0.6, "type", type),
        rest(3.4, type),
        go(0.8, "places", places),
        rest(2, places),
        go(1.6, "in", blind),
        rest(3, blind),
      ],
    },
    {
      id: "wire",
      title: "Where a result comes from",
      controls: [],
      beats: [
        go(0.5, "where", where),
        rest(1.8, where),
        go(1.2, "upper wire", take),
        rest(1.6, take),
        go(1.2, "lower wire", wires),
        rest(1.2, wires),
        go(3.2, "swapped", swap),
        rest(1.2, swap),
      ],
    },
    {
      id: "four",
      title: "How many functions?",
      controls: [],
      beats: [
        go(1.5, "again", either),
        rest(0.6, either),
        go(2.6, "four", either),
        go(0.6, "count", four),
        rest(3.6, four),
        go(1, "numbers", test),
        rest(2, test),
        go(0.5, "one test", which),
        rest(2.6, which),
      ],
    },
    {
      id: "ask",
      title: "A closed function",
      controls: ["guess"],
      beats: [
        ...quiet([
          go(1.4, "closed", closed),
          rest(1, closed),
          go(2.4, "2 and 2", small),
          rest(1.2, small),
          go(1, "ask", ask),
        ]),
        { ...rest(12, ask), ask: "guess" as const },
        go(0.9, "open", reply),
        rest(0.4, reply),
        go(2.6, "3 and 3", reply),
        rest(0.4, reply),
        ...quiet([rest(2.4, size), go(1, "dog and dog", animals), rest(1.8, animals)]),
      ],
    },
    {
      id: "numbers",
      title: "A function for numbers",
      controls: [],
      beats: [
        go(1.6, "int", int),
        rest(1.5, int),
        go(1, "wires of 2", same),
        go(2.4, "also 2 and 2", same),
        rest(0.8, same),
        go(1, "9 and 3", compare),
        rest(1.2, compare),
        go(1.2, "other wires", change),
        rest(0.6, change),
        go(2.4, "9 and 9", change),
        rest(0.2, change),
        rest(2.4, more),
      ],
    },
    {
      id: "one",
      title: "One value",
      controls: [],
      beats: [
        go(1.6, "one", one),
        rest(0.8, one),
        go(2, "same key", only),
        rest(0.8, only),
        go(0.5, "borrowed", back),
        rest(3.4, back),
        go(0.5, "name", name),
        rest(3.4, name),
        go(0.5, "limit", limit),
        rest(3.6, limit),
      ],
    },
    {
      id: "try",
      title: "Change the wires",
      controls: ["upper", "lower", "values"],
      beats: [...quiet([go(1.2, "two again", connect), go(2.2, "try", connect)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
