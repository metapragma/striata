import { count } from "../../math/disk/bill";
import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, type OuterModel, type OuterParams, shotOf } from "./math";
import { CONDITIONS, PLACES } from "./math/join";
import { Overlay } from "./overlay";

type OuterBeat = Beat<OuterParams, OuterModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: OuterBeat["caption"]): OuterBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: OuterBeat["caption"]): OuterBeat => ({
  duration,
  caption,
});

const tables = "Five pilots and six flights.";
const wish = "Show each pilot’s Monday flights.";

const on = "“On”: pairs with the same id.";
const left = "“Left” gives Chen an empty row.";

const monday = "“Where” keeps only Monday.";
const test = "Chen’s day is empty: unknown.";
const two = "Only two rows stay.";
const lost = "Chen came in, and went out again.";

const up = "The condition goes up to “on”.";
const many = "How many pilots are in the list?";
const said = ({ says }: OuterModel): string =>
  says === null ? "Five." : `${says === 3 ? "Right" : "No"}: five.`;
const pass = "Two pairs pass the condition.";
const add = "Then three get an empty row.";
const all = "All five pilots are in the list.";
const between = "The empty row comes in between.";

const explore = ({ untouched, rows, names, pilots }: OuterModel): string =>
  untouched
    ? "Click the condition to move it."
    : `${count(rows, "row")}, ${names} of ${pilots} pilots.`;

/** Why a condition in "where" can take away the row that a left join has added. */
export const scene = defineScene<OuterParams, OuterModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "How many pilots are in the list?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    place: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: PLACES.length - 1 },
    },
    condition: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: CONDITIONS.length - 1 },
    },
  },
  steps: [
    {
      id: "question",
      title: "Each pilot",
      controls: [],
      beats: [rest(2.8, tables), go(0.4, "wish", wish), rest(4.4, wish)],
    },
    {
      id: "join",
      title: "A left join",
      controls: [],
      beats: [go(1.8, "on", on), rest(2.6, on), go(0.8, "left", left), rest(3.6, left)],
    },
    {
      id: "where",
      title: "The condition in “where”",
      controls: [],
      beats: [
        go(0.8, "monday", monday),
        rest(2.4, monday),
        go(1.8, "test", test),
        rest(3.4, test),
        go(0.5, "two", two),
        rest(3.4, two),
        go(0.5, "lost", lost),
        rest(2.4, lost),
      ],
    },
    {
      id: "on",
      title: "The condition in “on”",
      controls: ["says"],
      beats: [
        { ...go(1.8, "up", up), controls: [] },
        { ...rest(3, up), controls: [] },
        { ...go(0.25, "many", many), controls: [] },
        { ...rest(1, many), controls: [] },
        { ...rest(9, many), ask: "says" },
        go(0.25, "said", said),
        rest(1.2, said),
        go(1.6, "pass", pass),
        rest(3.2, pass),
        go(0.8, "add", add),
        rest(3.4, add),
        go(0.5, "all", all),
        rest(3.2, all),
        go(0.4, "between", between),
        rest(3, between),
        go(0.4, "meaning", between),
        rest(3.4, between),
      ],
    },
    {
      id: "try",
      title: "Move the condition yourself",
      controls: ["place", "condition"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [{ ...go(0.8, "try", explore), controls: [] }, rest(4.8, explore)],
    },
  ],
  model,
  Overlay,
});
