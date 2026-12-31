import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type DoorModel, type DoorParams, model } from "./math";
import { ANSWERS, RULE_WORDS } from "./math/draw";
import { type Question, shotOf } from "./math/film";
import { CHECKS, STARTS } from "./math/night";
import { Overlay } from "./overlay";

type DoorBeat = Beat<DoorParams, DoorModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: DoorBeat["caption"]): DoorBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: DoorBeat["caption"]): DoorBeat => ({ duration, caption });
/** The time to answer a question. */
const ask = (question: Question, caption: string): DoorBeat => ({
  ...rest(12, caption),
  ask: question,
});
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly DoorBeat[]): readonly DoorBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const north = ({ story }: DoorModel): string => `The north door has ${story.north} guards.`;
const south = ({ story }: DoorModel): string => `The south door has ${story.south} guards too.`;
const four = ({ story }: DoorModel): string => `Here both meet: ${story.all} guards in all.`;
const sums = "Each place has its own sum.";
const rule = `The rule: ${RULE_WORDS} in all.`;

const look = "Ada and Ben look at the same time.";
const adaPlans = ({ story }: DoorModel): string => `Ada may send one home: ${story.middle} stay.`;
const benPlans = ({ story }: DoorModel): string => `Ben may send one home: ${story.middle} stay.`;
const both = "Both do it. How many guards stay?";
const reply = ({ said, story }: DoorModel): string => {
  const words = `nly ${story.low} will stay.`;
  return said.both === null
    ? `O${words}`
    : `${said.both === `${story.low}` ? "Right" : "No"}: o${words}`;
};
const broken = ({ story }: DoorModel): string => `Now only ${story.low} stay: the rule breaks.`;
const alone = "Each change alone was good.";
const old = ({ story }: DoorModel): string =>
  `When Ben wrote, it was ${story.middle}, not ${story.all}.`;

const night = "The same night again.";
const check = "Now the database checks writes.";
const writes = ({ story }: DoorModel): string => `Ada writes: ${story.less} at the north door.`;
const compares = "It checks only the row Ben writes.";
const stops = "Does this check stop Ben?";
const same = ({ said }: DoorModel): string =>
  `${said.stops === "No" ? "Right" : "No"}: nobody changed south.`;
const lets = ({ story }: DoorModel): string => `So Ben writes, and only ${story.low} stay.`;

const back = "Back: Ben has not written yet.";
const wide = "Now it checks both rows Ben read.";
const refused = "North has changed. Ben must stop.";
const looksAgain = ({ story }: DoorModel): string => `Ben looks again: ${story.middle} in all.`;
const again = "May Ben send one home now?";
const no = ({ said, story }: DoorModel): string =>
  `${said.again === "No" ? "Right" : "No"}: only ${story.low} would stay.`;
const good = ({ story }: DoorModel): string => `So ${story.good} stay, and the rule holds.`;

const explore = ({ own }: DoorModel): string => {
  const { night, end } = own;
  if (!own.touched) {
    return "Choose a start place and a check.";
  }
  if (!night.ada && !night.ben) {
    return `${own.start} in all: nobody may go home.`;
  }
  if (!own.good) {
    return `Two go home, and only ${end} stay.`;
  }
  if (!night.refused) {
    return `Two go home, and ${end} stay: all good.`;
  }
  return night.ben ? "Ben looks again. One more goes." : `Ben looks again and stops. ${end} stay.`;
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
 * Why two good changes can break a rule. All pairs of two numbers are places in a plane, and the
 * rule is an edge. Two people start at the same place, and each one goes one step to another side.
 * Each step ends on the good side of the edge, and both steps together can end on the bad side.
 */
export const scene = defineScene<DoorParams, DoorModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    both: answers("both", both),
    stops: answers("stops", stops),
    again: answers("again", again),
    start: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: STARTS.length } },
    check: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: CHECKS.length } },
  },
  steps: [
    {
      id: "doors",
      title: "Two doors, one rule",
      controls: [],
      beats: [
        rest(0.6, north),
        go(1, "north", north),
        rest(1.2, north),
        go(1, "south", south),
        rest(1.6, south),
        go(0.8, "four", four),
        rest(2, four),
        go(1.2, "sums", sums),
        rest(1.2, sums),
        go(1.2, "rule", rule),
        rest(2.4, rule),
      ],
    },
    {
      id: "look",
      title: "Both look",
      controls: ["both"],
      beats: [
        ...quiet([
          go(0.8, "both look", look),
          rest(1.8, look),
          go(1, "Ada plans", adaPlans),
          rest(1.6, adaPlans),
          go(1, "Ben plans", benPlans),
          rest(1.6, benPlans),
          go(0.5, "ask both", both),
        ]),
        ask("both", both),
        go(1, "Ada is first", reply),
        rest(1, reply),
        go(1, "both write", broken),
        rest(2, broken),
        go(0.8, "each alone", alone),
        rest(2, alone),
        go(0.6, "old four", old),
        rest(3, old),
      ],
    },
    {
      id: "own",
      title: "A check in each write",
      controls: ["stops"],
      beats: [
        ...quiet([
          go(1.2, "next night", night),
          rest(0.8, night),
          rest(2.2, check),
          go(1, "Ada writes", writes),
          rest(1.6, writes),
          go(0.8, "one row", compares),
          rest(2, compares),
          go(0.5, "ask stops", stops),
        ]),
        ask("stops", stops),
        go(0.5, "not stopped", same),
        rest(1.8, same),
        go(1.2, "Ben writes", lets),
        rest(2, lets),
      ],
    },
    {
      id: "read",
      title: "A wider check",
      controls: ["again"],
      beats: [
        ...quiet([
          go(1, "back", back),
          rest(1, back),
          go(1, "both rows", wide),
          rest(1.4, wide),
          go(0.8, "refused", refused),
          rest(1.8, refused),
          go(1, "looks again", looksAgain),
          rest(1.6, looksAgain),
          go(0.5, "ask again", again),
        ]),
        ask("again", again),
        go(1, "only two", no),
        rest(1.8, no),
        go(1, "three stay", good),
        rest(3, good),
      ],
    },
    {
      id: "try",
      title: "You choose the start",
      controls: ["start", "check"],
      beats: [...quiet([go(1, "last night", explore), go(1.2, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
