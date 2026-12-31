import { count } from "../../math/disk/bill";
import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type CollectModel, type CollectParams, model, OWN, shotOf } from "./math";
import { COUNT, LOADS } from "./math/rows";
import { Overlay } from "./overlay";

type CollectBeat = Beat<CollectParams, CollectModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: CollectBeat["caption"]): CollectBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: CollectBeat["caption"]): CollectBeat => ({
  duration,
  caption,
});

const index = "An index on the disk, in order.";
const rows = "New rows come in any order.";
const one = "Row 14 needs its page: one jump.";
const three = "3, 20 and 9: three more jumps.";
const each = "4 new rows: 4 jumps.";

const collect = "Start again: collect them first.";
const order = "In memory, order costs no jump.";
const full = "Full? Write them in one piece.";
const single = "4 new rows: only 1 jump.";
const more = "The next rows make new runs.";
const all = "16 new rows: 4 jumps, not 16.";

const where = "But where is row 5 now?";
const no = "The newest run does not have it.";
const yes = "The next one has it. Stop here.";
const ask = "Find row 13. How many runs?";
const said = (m: CollectModel): string =>
  m.guess === null
    ? `All ${m.looks}: it is in the oldest one.`
    : m.guess === m.looks
      ? `Yes, all ${m.looks}: it is in the oldest.`
      : `Not ${m.guess}, but all ${m.looks}: it is old.`;

const merge = "So from time to time, merge them.";
const now = "Now one look is enough.";
const again = (m: CollectModel): string => `But ${m.again} rows are written again.`;
const eachTime = "Merge each time?";
const atOnce = (m: CollectModel): string => `${eachTime} ${m.atOnce} rows written.`;
const choose = "Few looks or few writes: choose.";

const remove = "Delete 9? Write a marker.";
const hides = "It is newer, so it hides row 9.";
const down = "The next run takes it to disk.";
const drops = "A later merge drops both.";

const explore = ({ own, untouched }: CollectModel): string =>
  untouched
    ? "Back to 5 runs. Merge, or not?"
    : `${count(own.looks, "look")}, ${own.written} rows written.`;

/** Why it is cheap to collect new rows and to merge them later, and what a search pays for it. */
export const scene = defineScene<CollectParams, CollectModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: "How many runs?", min: 1, max: LOADS.length + 2 },
    },
    merged: {
      initial: OWN.merged,
      snap: true,
      control: { kind: "direct", min: 0, max: LOADS.length },
    },
    find: {
      initial: OWN.find,
      snap: true,
      control: { kind: "direct", min: 1, max: COUNT },
    },
  },
  steps: [
    {
      id: "jumps",
      title: "Each row to its page",
      controls: [],
      beats: [
        rest(3, index),
        go(1.6, "rows", rows),
        rest(1.4, rows),
        go(1.2, "fall 1", one),
        rest(1.4, one),
        go(1.1, "fall 2", three),
        go(1.1, "fall 3", three),
        go(1.1, "fall 4", three),
        rest(0.4, three),
        go(0.4, "back", each),
        rest(1.8, each),
        go(0.4, "large", each),
        rest(1.8, each),
      ],
    },
    {
      id: "collect",
      title: "Collect first",
      controls: [],
      beats: [
        go(0.25, "empty", collect),
        rest(2, collect),
        go(2, "load 1", collect),
        rest(2.4, order),
        go(1.6, "run 1", full),
        rest(1.6, full),
        go(0.4, "stay", single),
        rest(2, single),
        go(1.3, "load 2", more),
        rest(0.4, more),
        go(1, "run 2", more),
        go(1.3, "load 3", more),
        rest(0.4, more),
        go(1, "run 3", more),
        go(1.3, "load 4", more),
        rest(0.4, more),
        go(1, "run 4", more),
        go(0.6, "pile", all),
        rest(2.4, all),
      ],
    },
    {
      id: "search",
      title: "Search the runs",
      controls: ["guess"],
      beats: [
        { ...go(0.25, "where", where), controls: [] },
        { ...rest(1.8, where), controls: [] },
        { ...go(0.8, "look 1", where), controls: [] },
        { ...rest(2, no), controls: [] },
        { ...go(0.8, "look 2", no), controls: [] },
        { ...rest(2.4, yes), controls: [] },
        { ...go(0.4, "ask", ask), controls: [] },
        { ...rest(8, ask), ask: "guess" },
        go(2, "looks", said),
        rest(3.4, said),
      ],
    },
    {
      id: "merge",
      title: "Merge the runs",
      controls: [],
      beats: [
        go(0.25, "merge", merge),
        rest(1.4, merge),
        go(7, "merged", merge),
        rest(0.4, merge),
        go(0.8, "one", now),
        rest(2.6, now),
        go(0.4, "again", again),
        rest(2.4, again),
        go(1.6, "once", eachTime),
        rest(3.8, atOnce),
        go(0.4, "choose", choose),
        rest(3, choose),
        go(0.4, "name", choose),
        rest(2.6, choose),
      ],
    },
    {
      id: "delete",
      title: "Delete a row",
      controls: [],
      beats: [
        go(0.25, "marker", remove),
        rest(2.8, remove),
        go(0.6, "hides", hides),
        rest(2.8, hides),
        go(1.2, "down", down),
        rest(2.2, down),
        go(0.4, "meets", drops),
        rest(1, drops),
        go(4.5, "drops", drops),
        rest(2, drops),
      ],
    },
    {
      id: "try",
      title: "Merge and search",
      controls: ["merged", "find"],
      // The picture of the person is there at the stop of this step, and then the controls come.
      beats: [{ ...go(0.25, "try", explore), controls: [] }, rest(5.35, explore)],
    },
  ],
  model,
  Overlay,
});
