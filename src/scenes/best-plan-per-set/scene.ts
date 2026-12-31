import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, type SearchModel, type SearchParams, START, shotOf } from "./math";
import { LARGER } from "./math/draw";
import { WEEKS } from "./math/tables";
import { Overlay } from "./overlay";

type SearchBeat = Beat<SearchParams, SearchModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: SearchBeat["caption"]): SearchBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: SearchBeat["caption"]): SearchBeat => ({
  duration,
  caption,
});
/** The controls of a step come with its question. */
const before = (...beats: readonly SearchBeat[]): readonly SearchBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const start = "Four tables: which joins first?";
const one = "One order makes 18 rows in all.";
const many = "But there are 15 orders.";

const pairs = "First, one card for each pair.";

const three = "Three tables have three cuts.";
const ask = "Later, join hotels. Can 14 win?";
const said = ({ says }: SearchModel): string =>
  `${says !== null && ANSWERS[says - 1] === "no" ? "Right:" : "No:"} all give the same 5 rows.`;
const keep = "So keep only the best: 8 in all.";

const threes = "Do this for each set of three.";
const all = "The last card has seven cuts.";
const won = "The best order makes 11 in all.";
const unused = "It does not use the 8.";

const four = "With 4 tables, it saves little.";
const ten = "With 10 tables, it saves a lot.";
const sorted = "But here, only rows count.";

const explore = ({ untouched, isAll, set, fewest }: SearchModel): string =>
  untouched
    ? "Click a card, or another week."
    : isAll
      ? `The best order makes ${fewest} in all.`
      : `${set}: ${fewest} in all.`;

/** Why a search for the best join order keeps one order for each set of tables, and what this saves. */
export const scene = defineScene<SearchParams, SearchModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Can the order with 14 still win later?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    week: {
      initial: START.week,
      snap: true,
      control: { kind: "direct", min: 0, max: WEEKS.length - 1 },
    },
    card: {
      initial: START.card,
      snap: true,
      control: { kind: "direct", min: 0, max: LARGER.length - 1 },
    },
  },
  steps: [
    {
      id: "orders",
      title: "Four tables, many orders",
      controls: [],
      beats: [
        rest(3.4, start),
        go(1.2, "one", one),
        rest(3.8, one),
        go(0.8, "many", many),
        rest(3.4, many),
      ],
    },
    {
      id: "pairs",
      title: "One card for each pair",
      controls: [],
      beats: [go(1.4, "pairs", pairs), rest(3.4, pairs)],
    },
    {
      id: "three",
      title: "Three tables, three cuts",
      controls: ["says"],
      beats: [
        ...before(go(3.6, "three", three), rest(3.2, three), go(0.4, "ask", ask), rest(1, ask)),
        { ...rest(9, ask), ask: "says" },
        go(0.8, "said", said),
        rest(3.6, said),
        go(1, "keep", keep),
        rest(3, keep),
      ],
    },
    {
      id: "all",
      title: "All sets",
      controls: [],
      beats: [
        go(1.8, "threes", threes),
        rest(3.4, threes),
        go(4.6, "all", all),
        rest(2.6, all),
        go(1.4, "won", won),
        rest(4, won),
        go(0.5, "unused", unused),
        rest(3.4, unused),
      ],
    },
    {
      id: "work",
      title: "How much work it saves",
      controls: [],
      beats: [
        go(1, "four", four),
        rest(3.4, four),
        go(1.2, "ten", ten),
        rest(3.8, ten),
        go(0.4, "sorted", sorted),
        rest(3.8, sorted),
      ],
    },
    {
      id: "try",
      title: "Look into the cards",
      controls: ["week", "card"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [...before(go(1.4, "try", explore)), rest(4.8, explore)],
    },
  ],
  model,
  Overlay,
});
