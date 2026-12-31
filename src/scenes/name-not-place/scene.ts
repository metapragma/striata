import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, type PointerModel, type PointerParams, START, shotOf } from "./math";
import { NEWS, PILOTS } from "./math/table";
import { Overlay } from "./overlay";

type PointerBeat = Beat<PointerParams, PointerModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: PointerBeat["caption"]): PointerBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: PointerBeat["caption"]): PointerBeat => ({
  duration,
  caption,
});

const start = "Which page has the row of Chen?";
const look = "The index says: page 1.";

const comes = "Max comes, with the id 15.";
const cut = "So the page is cut in two.";
const when = "How many entries are wrong now?";
const said = ({ says }: PointerModel): string =>
  says === null
    ? "Two entries are wrong."
    : `${ANSWERS[says - 1] === "2" ? "Right" : "No"}: two are wrong.`;
const miss = "The index leads to the old page.";
const each = "A table can have many indexes.";

const ids = "Another way: store the id.";
const through = "The tree by id knows the page.";
const again = "Max comes again, with the id 15.";
const sign = "The tree gets one new sign: 30.";
const still = "No entry with an id is wrong.";

const price = "But to get a row, you read more.";
const many = "100 rows: 200 reads, not 100.";
const stay = "If no row moves, store the page.";

const explore = ({ untouched, wrong }: PointerModel): string =>
  untouched
    ? "Take a new row, or click a name."
    : wrong === 0
      ? "No cut, so no entry is wrong."
      : `${wrong} ${wrong === 1 ? "entry has" : "entries have"} a wrong page.`;

/** Why an index stores the id of a row and not its page, and what this costs. */
export const scene = defineScene<PointerParams, PointerModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "How many entries have a wrong page now?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    news: {
      initial: START.news,
      snap: true,
      control: { kind: "direct", min: 0, max: NEWS.length - 1 },
    },
    name: {
      initial: START.name,
      snap: true,
      control: { kind: "direct", min: 0, max: PILOTS.length },
    },
  },
  steps: [
    {
      id: "look",
      title: "The entry stores the page",
      controls: [],
      beats: [rest(3.6, start), go(1.8, "look", look), rest(3.2, look)],
    },
    {
      id: "cut",
      title: "One new row",
      controls: ["says"],
      beats: [
        { ...go(0.7, "comes", comes), controls: [] },
        { ...rest(3, comes), controls: [] },
        { ...go(3.4, "cut", cut), controls: [] },
        { ...rest(3, cut), controls: [] },
        { ...go(0.25, "when", when), controls: [] },
        { ...rest(1, when), controls: [] },
        { ...rest(9, when), ask: "says" },
        go(0.4, "said", said),
        rest(3.2, said),
        go(1.6, "miss", miss),
        rest(3, miss),
        go(0.5, "each", each),
        rest(3.4, each),
      ],
    },
    {
      id: "ids",
      title: "The entry stores the id",
      controls: [],
      beats: [
        go(1.8, "back", ids),
        go(0.9, "ids", ids),
        rest(3.2, ids),
        go(2.2, "through", through),
        rest(3.4, through),
        go(3.2, "recut", again),
        go(1.2, "sign", sign),
        rest(3.4, sign),
        go(2.2, "still", still),
        rest(3.6, still),
      ],
    },
    {
      id: "price",
      title: "The price",
      controls: [],
      beats: [
        go(2.2, "price", price),
        rest(3.4, price),
        go(0.4, "many", many),
        rest(3.4, many),
        go(1.8, "stay", stay),
        rest(3.6, stay),
      ],
    },
    {
      id: "try",
      title: "Take another row, or another name",
      controls: ["news", "name"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [
        { ...go(2.6, "again", explore), controls: [] },
        { ...go(1.8, "try", explore), controls: [] },
        rest(4.8, explore),
      ],
    },
  ],
  model,
  Overlay,
});
