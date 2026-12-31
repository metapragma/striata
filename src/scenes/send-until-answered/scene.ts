import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type SendModel, type SendParams } from "./math";
import { MOST_COPIES, WAYS, type Way } from "./math/bank";
import { START, shotOf } from "./math/film";
import { Overlay } from "./overlay";

type SendBeat = Beat<SendParams, SendModel>;
type Caption = SendBeat["caption"];

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): SendBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): SendBeat => ({ duration, caption });
/** The picture changes, and then the person has time to read. */
const show = (move: number, shot: string, stay: number, caption: Caption): SendBeat[] => [
  go(move, shot, caption),
  rest(stay, caption),
];
/** Beats before a question: the person cannot answer yet. */
const quiet = (beats: readonly SendBeat[]): SendBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const two = "Ada and Bo are at two banks.";
const pays = ({ pays: ten }: SendModel): string => `Ada pays ${ten}. A message goes out.`;
const adds = ({ pays: ten }: SendModel): string => `Bo's bank adds ${ten} and answers.`;
const still = ({ together }: SendModel): string => `Together, they still have ${together}.`;

const again = "Once more from the start.";
const noAnswer = "But now, no answer comes.";
const perhaps = "Perhaps the message was lost.";
const orAnswer = "Or only the answer was lost.";
const same = "Ada's bank sees the same in both.";
const should = "Should it send again?";
const reply = ({ send }: SendModel): string => {
  switch (send) {
    case "yes":
      return "You said yes. Let us test both.";
    case "no":
      return "You said no. Let us test both.";
    default:
      return "Let us test both.";
  }
};
const stops = ({ pays: ten }: SendModel): string => `If it stops, ${ten} are gone above.`;
const sends = "If it sends again, above is right.";
const twice = ({ pays: ten }: SendModel): string => `But below, Bo gets two times ${ten}.`;
const neither = "Stop or send: one row goes wrong.";

const number = "Each payment gets a new number.";
const notes = "Below, Bo's bank noted the 7 too.";
const until = "Ada's bank sends 7 until answered.";
const fresh = "Above, 7 is new. So it counts.";
const known = "Below, 7 is noted. It adds nothing.";
const both = "Now both rows are right.";
const answers = "Bo's bank answers the copy too.";
const stop = "So Ada's bank drops 7 and stops.";
const keeps = "Bo's bank keeps 7 for late copies.";

const twoThings = "Once more: add 10 and note 7.";
const orders = "Above, 10 first. Below, 7 first.";
const canFail = "Bo's bank can fail between them.";
const works = "It works again, and 7 comes again.";
const wrong = "Above: 10 twice. Below: never.";
const oneStep = "Again, with 10 and 7 in one step.";
const orNothing = "One step saves both, or nothing.";
const comes = "It runs again. A copy of 7 comes.";
const right = "Both rows are right again.";

const early = "Now above, the answer goes first.";
const fails = "Then Bo's bank fails in both rows.";
const nobody = "Above, no 7 is left to send again.";
const last = "So the answer always comes last.";
const atAda = "Back to the start, at Ada's bank.";
const adaToo = "Take 10 and keep 7: also one step.";
const adaBefore = "Failed before: nothing is paid.";
const adaAfter = "Failed after: 7 is there to send.";

const free = "Three cases with no answer.";

const EXPLAIN = {
  "no number": "Each copy that comes adds 10.",
  "10 first": "Middle row: 10 counts two times.",
  "7 first": "Middle row: 10 never counts.",
  "one step": "Right each time. Change Bo's bank.",
} as const satisfies Record<Way, string>;
const explore = ({ own: { way, copies } }: SendModel): string =>
  copies === 0 ? "Click Ada to send a copy." : EXPLAIN[way];

const WORDS_OF_WAY = {
  "no number": "No number",
  "10 first": "10 first",
  "7 first": "7 first",
  "one step": "One step",
} as const satisfies Record<Way, string>;

/**
 * Why a sender must send until an answer comes, and why the receiver must note a number: with no
 * answer, the sender sees the same in more than one past. At the end, the person chooses how the
 * receiver works, and how often the message comes again.
 */
export const scene = defineScene<SendParams, SendModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    send: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: should, min: 1, max: 2, options: ["Yes", "No"] },
    },
    way: {
      initial: WAYS.indexOf(START.way),
      snap: true,
      control: {
        kind: "choice",
        label: "Bo's bank",
        options: WAYS.map((way) => WORDS_OF_WAY[way]),
      },
    },
    copies: {
      initial: START.copies,
      snap: true,
      control: { kind: "direct", min: 0, max: MOST_COPIES },
    },
  },
  steps: [
    {
      id: "pays",
      title: "One payment, two banks",
      controls: [],
      beats: [
        rest(2, two),
        ...show(1.5, "sent", 0.9, pays),
        go(0.9, "added", adds),
        ...show(1.4, "answered", 0.6, adds),
        rest(2.2, still),
      ],
    },
    {
      id: "silence",
      title: "No answer comes",
      controls: ["send"],
      beats: [
        ...quiet([
          ...show(0.8, "again", 1.2, again),
          ...show(1.2, "no answer", 1.1, noAnswer),
          ...show(0.8, "perhaps the message", 1.4, perhaps),
          ...show(1.1, "perhaps the answer", 1.2, orAnswer),
          ...show(0.8, "the same", 1.7, same),
        ]),
        { ...rest(12, should), ask: "send" },
        rest(1.8, reply),
        ...show(0.8, "stop", 1.6, stops),
        ...show(1.4, "send again", 0.3, sends),
        ...show(0.8, "added above", 1.2, sends),
        ...show(0.9, "added again", 1.7, twice),
        rest(2.3, neither),
      ],
    },
    {
      id: "number",
      title: "The message gets a number",
      controls: [],
      beats: [
        ...show(1, "a number", 1.3, number),
        rest(2.3, notes),
        ...show(1.4, "the copy", 0.9, until),
        ...show(0.9, "new above", 1.3, fresh),
        ...show(0.9, "known below", 1.7, known),
        rest(1.8, both),
        ...show(1.1, "answers too", 1, answers),
        ...show(0.9, "stops now", 1.4, stop),
        rest(2.3, keeps),
      ],
    },
    {
      id: "one-step",
      title: "Two things in one step",
      controls: [],
      beats: [
        ...show(1.5, "two things", 0.8, twoThings),
        ...show(0.6, "two orders", 1.6, orders),
        ...show(0.8, "fails between", 1.8, canFail),
        ...show(1.1, "works again", 1.2, works),
        ...show(0.8, "both wrong", 2.4, wrong),
        ...show(1, "one step", 1.4, oneStep),
        ...show(0.8, "before or after", 1.8, orNothing),
        ...show(1, "7 comes again", 0.5, comes),
        go(0.8, "both right", comes),
        rest(2.4, right),
      ],
    },
    {
      id: "step-then-send",
      title: "First the step, then send",
      controls: [],
      beats: [
        ...show(1.4, "answers first", 1.1, early),
        ...show(0.9, "both fail", 1.4, fails),
        ...show(1.1, "again below", 1.8, nobody),
        rest(2.2, last),
        ...show(1, "Ada's bank before", 1.3, atAda),
        ...show(1, "Ada's bank fails", 1.4, adaToo),
        rest(2.2, adaBefore),
        go(0.5, "Ada's bank works", adaAfter),
        ...show(0.9, "goes out", 1.3, adaAfter),
        ...show(1.2, "free", 1.6, free),
      ],
    },
    {
      id: "free",
      title: "Let it come again and again",
      controls: ["way", "copies"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
