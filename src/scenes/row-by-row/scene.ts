import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, type PipelineModel, type PipelineParams, shotOf } from "./math";
import { CONDITIONS, FIRST, MOST } from "./math/plan";
import { Overlay } from "./overlay";

type PipelineBeat = Beat<PipelineParams, PipelineModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: PipelineBeat["caption"]): PipelineBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: PipelineBeat["caption"]): PipelineBeat => ({
  duration,
  caption,
});

const plan = "Which pilots fly on Friday?";
const orders = "Do the same work in two orders.";
const unit = "A move is one job for one row.";

const early = "Row by row: an answer at move 3.";
const wait = "Three rows wait for the join.";
const start = "By operation: an answer at move 7.";
const end = "Both orders end at move 9.";
const pipe = "Row by row works as a pipeline.";

const sort = "Now order the answer by code.";
const when = "When does the first answer come?";
const said = ({ says }: PipelineModel): string =>
  says === null ? "At move 12." : `${says === ANSWERS.length ? "Right" : "No"}: at move 12.`;
const later = "The sort has one row, and waits.";
const still = "It has two rows, and still waits.";
const small = "The last row is the first answer.";
const ends = "The pipeline ends at the sort.";

const explore = ({ untouched, byRow, byOperation }: PipelineModel): string =>
  untouched
    ? "Click a move, or change the plan."
    : byRow === byOperation
      ? `Both orders answer at move ${byRow}.`
      : `Row by row: an answer at move ${byRow}.`;

/** Why a row that goes all the way gives an early answer, and why a sort does not. */
export const scene = defineScene<PipelineParams, PipelineModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "With the sort, at which move does the first answer come?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    clock: {
      initial: FIRST,
      snap: true,
      control: { kind: "direct", min: 1, max: MOST },
    },
    condition: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: CONDITIONS.length - 1 },
    },
    sort: {
      initial: 1,
      snap: true,
      control: { kind: "direct", min: 0, max: 1 },
    },
  },
  steps: [
    {
      id: "plan",
      title: "Two operations",
      controls: [],
      beats: [
        rest(3.8, plan),
        go(0.6, "orders", orders),
        rest(3.4, orders),
        go(0.4, "unit", unit),
        rest(3.6, unit),
      ],
    },
    {
      id: "moves",
      title: "Nine moves in two orders",
      controls: [],
      // While the clock runs, the old words stay. The new words come with their picture.
      beats: [
        go(3.6, "three", early),
        rest(3, early),
        go(3.2, "six", early),
        rest(3.4, wait),
        go(0.4, "store", wait),
        rest(3, wait),
        go(1.3, "seven", wait),
        rest(3, start),
        go(2.2, "nine", start),
        rest(3.2, end),
        go(0.4, "pipe", pipe),
        rest(3.4, pipe),
      ],
    },
    {
      id: "sort",
      title: "A sort at the end",
      controls: ["says"],
      beats: [
        { ...go(1.8, "again", sort), controls: [] },
        { ...go(0.8, "sort", sort), controls: [] },
        { ...rest(3, sort), controls: [] },
        { ...go(0.25, "when", when), controls: [] },
        { ...rest(1, when), controls: [] },
        { ...rest(9, when), ask: "says" },
        go(0.25, "said", said),
        rest(1.2, said),
        go(3.6, "four", said),
        rest(3.2, later),
        go(3.6, "eight", later),
        rest(3, still),
        go(3.3, "eleven", still),
        go(3, "twelve", small),
        rest(3.4, small),
        go(0.4, "ends", ends),
        rest(3.4, ends),
        go(0.4, "need", ends),
        rest(3.4, ends),
      ],
    },
    {
      id: "try",
      title: "Change the plan yourself",
      controls: ["clock", "condition", "sort"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [{ ...go(1.4, "try", explore), controls: [] }, rest(4.8, explore)],
    },
  ],
  model,
  Overlay,
});
