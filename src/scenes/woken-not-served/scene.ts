import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type BakeryModel, type BakeryParams, model } from "./math";
import { WAKES } from "./math/bakery";
import { ANSWERS } from "./math/draw";
import { type Question, shotOf } from "./math/film";
import { Overlay } from "./overlay";

type BakeryBeat = Beat<BakeryParams, BakeryModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: BakeryBeat["caption"]): BakeryBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: BakeryBeat["caption"]): BakeryBeat => ({
  duration,
  caption,
});
/** The time to answer a question. */
const ask = (question: Question, caption: string): BakeryBeat => ({
  ...rest(12, caption),
  ask: question,
});
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly BakeryBeat[]): readonly BakeryBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const start = "Ada found no bread, and sleeps.";
const ben = "Ben comes with bread, and goes in.";
const cid = "Cid comes too, and joins the line.";
const puts = "Ben puts the bread on the table.";
const calls = "Ben calls, and Ada wakes up.";
const joins = "Ada goes to the end of the line.";
const awake = "Ada is awake, but not inside.";

const goes = "Ben goes out. The room is free.";
const gets = "Who gets the bread?";
const first = ({ said }: BakeryModel): string => {
  const why = "Cid was first in the line.";
  return said.gets === null ? why : `${said.gets === "Cid" ? "Right" : "No"}: ${why}`;
};
const takes = "Cid takes the bread, and goes out.";
const none = "Ada comes in. The table is empty.";

const wrong = "With if, Ada would not look again.";
const loop = "The call only means: look again.";
const again = "Ada sleeps again. The room is free.";
const dan = "Dan brings bread, and calls.";
const alone = "Now nobody is ahead of Ada.";
const served = "Ada looks, and takes the bread.";

const nextDay = "The next day, two customers sleep.";
const two = "Two bakers come. Ben goes in.";
const wakes = "Ben brings bread, and wakes Ada.";
const behind = "Ada goes behind Dan in the line.";
const full = "Dan goes in, but the table is full.";
const same = "So Dan sleeps on the same bench.";
const next = "Ada comes in, and takes the bread.";
const empty = "The table is empty. Ada must call.";
const needs = "Who should wake up: Cid or Dan?";
const chance = ({ said }: BakeryModel): string =>
  said.needs === "Dan" ? "Right, Dan. But the call wakes Cid." : "Dan has bread, but Cid wakes up.";
const blind = "A call cannot choose the sleeper.";
const leaves = "Cid joins the line. Ada goes out.";
const nothing = "Cid comes in, and finds no bread.";
const sleeps = "Cid sleeps again, and no one calls.";
const ever = "Dan has bread, and both sleep.";

const back = "Back to Ada's call.";
const explore = ({ wake }: BakeryModel): string => {
  switch (wake) {
    case null:
      return "Choose who wakes up.";
    case "Cid":
      return "Cid finds no bread, and both sleep.";
    case "Dan":
      return "Luck: this time, the call wakes Dan.";
    case "both":
      return "Cid finds none, but Dan has bread.";
    case "benches":
      return "Ada calls only the bakers' bench.";
  }
};

const answers = (question: Question, label: string) => ({
  initial: 0,
  snap: true,
  control: {
    kind: "answer" as const,
    label,
    min: 1,
    max: ANSWERS[question].length,
    options: [...ANSWERS[question]],
  },
});

/**
 * Why a thread must look again after each wake-up. A map shows the places of the people: a bench for
 * sleepers, a line at the door, and a room for one person. A call moves a person from the bench to
 * the end of the line, and not into the room, so another person can take the bread first.
 */
export const scene = defineScene<BakeryParams, BakeryModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    gets: answers("gets", gets),
    needs: answers("needs", needs),
    wake: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: WAKES.length } },
  },
  steps: [
    {
      id: "call",
      title: "A call",
      controls: [],
      beats: [
        rest(2.2, start),
        go(0.9, "Ben comes", ben),
        go(0.9, "Ben is inside", ben),
        rest(0.8, ben),
        go(0.9, "Cid comes", cid),
        rest(1.3, cid),
        go(0.9, "bread", puts),
        rest(1.2, puts),
        go(0.8, "Ben calls", calls),
        rest(1.5, calls),
        go(1.2, "Ada is awake", joins),
        rest(1.4, joins),
        go(0.6, "names", awake),
        rest(3, awake),
      ],
    },
    {
      id: "first",
      title: "Who gets the bread?",
      controls: ["gets"],
      beats: [
        ...quiet([go(1, "Ben goes", goes), rest(1.2, goes), go(0.5, "ask gets", gets)]),
        ask("gets", gets),
        go(1, "Cid is inside", first),
        rest(1.2, first),
        go(0.9, "Cid takes", takes),
        rest(0.4, takes),
        go(0.9, "Cid goes", takes),
        go(0.9, "Ada is inside", none),
        rest(2.2, none),
      ],
    },
    {
      id: "again",
      title: "Look again",
      controls: [],
      beats: [
        go(0.6, "wrong", wrong),
        rest(3, wrong),
        go(0.6, "loop", loop),
        rest(2.4, loop),
        go(1.3, "Ada sleeps", again),
        rest(1.2, again),
        go(0.7, "Dan comes", dan),
        go(0.7, "Dan is inside", dan),
        go(0.7, "more bread", dan),
        go(0.7, "Dan calls", dan),
        rest(0.8, dan),
        go(0.9, "Ada is next", alone),
        go(0.8, "Dan goes", alone),
        go(0.8, "Ada is in again", alone),
        rest(0.4, alone),
        go(0.9, "Ada takes", served),
        rest(2, served),
      ],
    },
    {
      id: "bench",
      title: "One bench for all",
      controls: ["needs"],
      beats: [
        ...quiet([
          go(0.7, "evening", nextDay),
          go(0.7, "next day", nextDay),
          rest(1.4, nextDay),
          go(0.9, "both bakers", two),
          go(0.9, "Ben first", two),
          rest(0.8, two),
          go(0.7, "bread again", wakes),
          go(0.7, "Ben calls Ada", wakes),
          rest(1, wakes),
          go(1, "Ada is last", behind),
          go(0.8, "Ben is done", behind),
          rest(0.6, behind),
          go(0.9, "Dan is in", full),
          rest(1.7, full),
          go(1.2, "Dan sleeps", same),
          rest(1.4, same),
          go(0.8, "Ada is in", next),
          go(0.8, "Ada has it", next),
          rest(0.6, next),
          rest(2.2, empty),
          go(0.5, "ask needs", needs),
        ]),
        ask("needs", needs),
        go(0.8, "Ada calls Cid", chance),
        rest(1.6, chance),
        rest(2.2, blind),
        go(0.9, "Cid is awake", leaves),
        go(0.8, "Ada is done", leaves),
        rest(0.6, leaves),
        go(0.9, "Cid is in", nothing),
        rest(1.4, nothing),
        go(1.2, "Cid sleeps", sleeps),
        rest(1.6, sleeps),
        rest(2.6, ever),
      ],
    },
    {
      id: "choose",
      title: "You choose who wakes up",
      controls: ["wake"],
      beats: [
        ...quiet([go(1.2, "back", back), rest(1, back), go(0.5, "try", explore)]),
        rest(6, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
