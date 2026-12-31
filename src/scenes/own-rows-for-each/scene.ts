import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, START, shotOf, type WindowModel, type WindowParams } from "./math";
import { FLIES } from "./math/tables";
import { RULES } from "./math/windows";
import { Overlay } from "./overlay";

type WindowBeat = Beat<WindowParams, WindowModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: WindowBeat["caption"]): WindowBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: WindowBeat["caption"]): WindowBeat => ({
  duration,
  caption,
});
/** The controls of a step come with its question. */
const before = (...beats: readonly WindowBeat[]): readonly WindowBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const start = "Show a total beside each flight.";
const one = "First, look at one flight.";
const each = "Each flight has a window.";

const melt = "Group by leaves one row per pilot.";
const back = "A window keeps all six flights.";

const day = "Now add all hours up to Tuesday.";
const ask = "What is the total in row one?";
const said = ({ says }: WindowModel): string =>
  `${says === null ? "It is" : ANSWERS[says - 1] === "7" ? "Right," : "No,"} 7: both flights count.`;
const steps = "The total goes up with each day.";

const row = "Or go up row by row.";
const two = "Or take a row and the one before.";

const first = "A rank counts the longer flights.";
const rank = "Two are longer: its rank is 3.";

const explore = ({ untouched, kind, hours, value }: WindowModel): string => {
  if (untouched) {
    return "Click a flight, or another window.";
  }
  if (kind === "sum") {
    return hours.length === 1
      ? `Only its own ${value} hours.`
      : `${hours.join(" + ")} = ${value} hours.`;
  }
  const { length } = hours;
  return `${length === 0 ? "No" : length} flight${length > 1 ? "s are" : " is"} longer, so rank ${value}.`;
};

/** How a window gives each row its own set of rows, and why "group by" gives fewer rows. */
export const scene = defineScene<WindowParams, WindowModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which total stands beside the first flight?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    rule: {
      initial: START.rule,
      snap: true,
      control: { kind: "direct", min: 0, max: RULES.length - 1 },
    },
    row: {
      initial: START.row,
      snap: true,
      control: { kind: "direct", min: 0, max: FLIES.length - 1 },
    },
  },
  steps: [
    {
      id: "own",
      title: "Each row has a window",
      controls: [],
      beats: [
        rest(3.2, start),
        go(1.8, "one", one),
        rest(4, one),
        go(1.8, "each", each),
        rest(3.6, each),
      ],
    },
    {
      id: "group",
      title: "Group by, or windows",
      controls: [],
      beats: [go(2.4, "melt", melt), rest(3.8, melt), go(2.2, "back", back), rest(3.4, back)],
    },
    {
      id: "day",
      title: "Up to its day",
      controls: ["says"],
      beats: [
        ...before(go(1.6, "day", day), rest(4, day), go(0.8, "ask", ask), rest(1, ask)),
        { ...rest(9, ask), ask: "says" },
        go(1.2, "said", said),
        rest(4, said),
        go(1.4, "steps", steps),
        rest(3.4, steps),
      ],
    },
    {
      id: "frame",
      title: "Row by row, or two rows",
      controls: [],
      beats: [go(1.4, "row", row), rest(4.2, row), go(1.4, "two", two), rest(4.2, two)],
    },
    {
      id: "rank",
      title: "A rank uses a window, too",
      controls: [],
      beats: [go(1.4, "first", first), rest(4, first), go(1.2, "rank", rank), rest(4, rank)],
    },
    {
      id: "try",
      title: "Your window and your row",
      controls: ["rule", "row"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [...before(go(0.8, "try", explore)), rest(4.8, explore)],
    },
  ],
  model,
  Overlay,
});
