import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type GraphModel, type GraphParams, model, shotOf } from "./math";
import { ORDERS } from "./math/code";
import { Overlay } from "./overlay";

type GraphBeat = Beat<GraphParams, GraphModel>;
type Caption = GraphBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): GraphBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): GraphBeat => ({ duration, caption });
const quiet = (beats: readonly GraphBeat[]): GraphBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const five = "Five lines of code, three registers.";
const run = "Run them: r1 ends with 126.";

const swap = "A compiler swaps lines 3 and 4.";
const test = "The same test gives the same result.";
const two = "But r3 was 0. Now it starts with 2.";
const not = "Now r1 and r2 are not the same.";

const nobody = "Nobody can test all numbers.";
const names = "So put names in their place.";
const box = "Each box is part of an expression.";
const takes = "On the right, r2 takes c, not c × 2.";

const mixed = "Now the order is 3, 1, 4, 2, 5.";
const ask = "Do all registers end the same?";
const reply = ({ guess }: GraphModel): string => {
  switch (guess) {
    case "yes":
      return "Right: both graphs are the same.";
    case "no":
      return "They do: both graphs are the same.";
    case null:
      return "Both graphs are the same.";
  }
};
const again = "Run it, and compare the graphs.";
const fit = "All signs and wires fit.";
const all = "So they are equal for all numbers.";

const sums = "Now the order is 2, 1, 3, 4, 5.";
const another = "This is another graph.";
const still = "But the values are still the same.";

const explore = ({ order, verdict, wrong }: GraphModel): string => {
  if (order === ORDERS[0]) {
    return "Click a line on the right.";
  }
  switch (verdict) {
    case "same":
      return "The same graph: always equal.";
    case "equal":
      return "Another graph, but equal values.";
    case "other":
      return `${wrong.join(" and ")} ${wrong.length === 1 ? "is" : "are"} not always the same.`;
  }
};

/**
 * Two orders of five lines of code. A test with numbers can miss an error. A run with names shows what
 * each register holds, and this has no order any more: only what reads what.
 */
export const scene = defineScene<GraphParams, GraphModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Do all registers end the same?",
        min: 1,
        max: 2,
        options: ["Yes", "No"],
      },
    },
    order: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: ORDERS.length - 1 },
    },
  },
  steps: [
    {
      id: "run",
      title: "One run",
      controls: [],
      beats: [rest(5.4, five), go(3.8, "run", run), rest(4.4, run)],
    },
    {
      id: "swap",
      title: "One test",
      controls: [],
      beats: [
        go(0.8, "copy", swap),
        go(1.2, "swap", swap),
        rest(1.4, swap),
        go(3, "again", test),
        go(0.6, "equal", test),
        rest(4, test),
        go(1, "two", two),
        rest(4, two),
        go(0.5, "not", not),
        rest(4, not),
      ],
    },
    {
      id: "names",
      title: "Names, not numbers",
      controls: [],
      beats: [
        go(0.5, "many", nobody),
        rest(4.4, nobody),
        go(1.4, "names", names),
        rest(4.4, names),
        go(0.5, "expression", box),
        rest(4, box),
        go(0.8, "takes", takes),
        rest(3.8, takes),
      ],
    },
    {
      id: "order",
      title: "Another order again",
      controls: ["guess"],
      beats: [
        ...quiet([
          go(0.7, "clear", mixed),
          go(1.2, "to mixed", mixed),
          go(0.9, "mixed", mixed),
          rest(1.4, mixed),
          rest(0.4, ask),
        ]),
        { ...rest(12, ask), ask: "guess" as const },
        go(3.6, "ran", again),
        go(0.5, "same", reply),
        rest(4.4, reply),
        ...quiet([go(1.8, "fit", fit), rest(1.8, fit), go(0.7, "straight", all), rest(5, all)]),
      ],
    },
    {
      id: "sums",
      title: "What the check cannot see",
      controls: [],
      beats: [
        go(0.7, "clear sums", sums),
        go(1.2, "to sums", sums),
        go(0.9, "sums order", sums),
        rest(0.8, sums),
        go(2.4, "sums ran", sums),
        go(0.5, "sums", another),
        rest(4.4, another),
        go(0.5, "form", still),
        rest(5.2, still),
      ],
    },
    {
      id: "try",
      title: "Your order",
      controls: ["order"],
      beats: [
        ...quiet([
          go(0.6, "clear own", explore),
          go(0.8, "own order", explore),
          go(1.6, "own", explore),
          rest(0.4, explore),
          go(0.4, "try", explore),
        ]),
        rest(4.8, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
