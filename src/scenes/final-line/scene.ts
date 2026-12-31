import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { CANDIDATES, type FinalModel, type FinalParams, model } from "./math";
import { START, shotOf } from "./math/film";
import { MACHINES, WRITERS, type Writer } from "./math/raft";
import { Overlay } from "./overlay";

type FinalBeat = Beat<FinalParams, FinalModel>;
type Caption = FinalBeat["caption"];

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): FinalBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): FinalBeat => ({ duration, caption });
/** The picture changes, and then the person has time to read. */
const show = (move: number, shot: string, stay: number, caption: Caption): FinalBeat[] => [
  go(move, shot, caption),
  rest(stay, caption),
];
/** Beats before a question: the person cannot answer yet. */
const quiet = (beats: readonly FinalBeat[]): FinalBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const five = "Five machines keep the same list.";
const leads = "E leads. It takes each new line.";
const writes = "It writes three, and is lost.";
const chooseA = "The others choose A as leader 2.";
const nextNumber = "Each leader gets the next number.";
const sends = "A writes Bo and sends it to two.";
const stays = "Each line keeps this number.";

const lostA = "Now A is lost, and E is back.";
const which = "Which machine can lead next?";
const reply = ({ next }: FinalModel): string => {
  if (next === null) {
    return "Let us try them.";
  }
  const { machine, canLead } = next;
  return canLead ? `Yes, ${machine} can. See why.` : `You chose ${machine}. Let us try.`;
};
const needs = "One vote each. Three must say yes.";
const asksE = "E has the longest list. It asks.";
const lastIs1 = "But its last number is only 1.";
const older = "Nobody votes for an older list.";
const notEnough = "E gets two votes. Not enough.";
const onlyD = "D gets only its own vote.";
const four = "C gets four votes. B would, too.";

const both = "B and C can win. Both have Bo.";
const threeHave = "Three have it. Three must say yes.";
const oneSays = "So one who has Bo must say yes.";
const never = "It says no to a list without Bo.";
const final = "So each next leader has Bo: final.";

const newLeader = "C leads now. It is leader 3.";
const replaces = "It sends its list to all.";
const wereNot = "Eli, Lea and Max were not final.";
const back = "A is back. It thinks that it leads.";
const refused = "But 2 is too small now. All refuse.";

const exception = "One exception: a line from before.";
const number3 = "E was leader 3. It wrote only Sam.";
const number4 = "A leads again, now as leader 4.";
const sendsOld = "It sends Bo, a line with number 2.";
const again = "A is lost, and E is back again.";
const canWin = "3 is newer than 2, so E can win.";
const goes = "Then E replaces Bo on B and C.";
const own = "Once more. A adds its own line.";
const cannot = "4 is newer than 3. E cannot win.";
const kim = "So Kim is final, and Bo with it.";
const counts = "A leader counts only its own lines.";

const explore = ({ own: result }: FinalModel): string => {
  if (result === null) {
    return "Click a machine. Can it win?";
  }
  const { machine, votes, canLead, hasBo } = result;
  const gets = `${machine} gets ${votes} ${votes === 1 ? "vote" : "votes"}`;
  if (!canLead) {
    return `${gets}. This is not enough.`;
  }
  return hasBo ? `${gets}, and it has Bo.` : `${gets}. Then Bo gets lost.`;
};

const WORDS_OF_WRITER = {
  "this leader": "Leader A",
  "an older leader": "An older leader",
} as const satisfies Record<Writer, string>;

/**
 * When a line of a list on many machines is final. The person looks for a machine that can
 * lead without the line, and there is none. Then the exception: a line of an older leader.
 * At the end, the person sets on how many machines the line is, and who wrote it.
 */
export const scene = defineScene<FinalParams, FinalModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    next: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: which,
        min: 1,
        max: CANDIDATES.length,
        options: CANDIDATES,
      },
    },
    copies: {
      initial: START.copies,
      snap: true,
      control: {
        kind: "slider",
        label: "Machines with Bo",
        min: 1,
        max: MACHINES.length,
        step: 1,
      },
    },
    writer: {
      initial: WRITERS.indexOf(START.writer),
      snap: true,
      control: {
        kind: "choice",
        label: "Who wrote Bo?",
        options: WRITERS.map((writer) => WORDS_OF_WRITER[writer]),
      },
    },
    asks: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: CANDIDATES.length },
    },
  },
  steps: [
    {
      id: "one-list",
      title: "One list on five machines",
      controls: [],
      beats: [
        rest(2.6, five),
        ...show(0.6, "E leads", 2, leads),
        go(1.2, "E writes", writes),
        ...show(0.7, "E is lost", 1.5, writes),
        ...show(0.6, "A leads", 1.9, chooseA),
        rest(2.4, nextNumber),
        go(0.7, "A writes", sends),
        ...show(1.1, "A sends", 1.2, sends),
        rest(2.3, stays),
      ],
    },
    {
      id: "vote",
      title: "The leader is lost",
      controls: ["next"],
      beats: [
        ...quiet([...show(0.8, "A is lost", 1.8, lostA), go(0.4, "the question", which)]),
        { ...rest(12, which), ask: "next" },
        ...show(0.4, "answered", 1.8, reply),
        rest(2.6, needs),
        ...show(0.6, "E asks", 1.9, asksE),
        rest(2.2, lastIs1),
        ...show(0.8, "E gets votes", 2, older),
        rest(2.3, notEnough),
        ...show(0.8, "D gets votes", 1.8, onlyD),
        ...show(0.8, "C gets votes", 2, four),
      ],
    },
    {
      id: "why",
      title: "Why the line is safe",
      controls: [],
      beats: [
        ...show(0.8, "both have Bo", 1.8, both),
        ...show(0.6, "three have Bo", 2, threeHave),
        ...show(0.8, "one says no", 1.8, oneSays),
        rest(2.2, never),
        ...show(0.8, "Bo is final", 2.2, final),
      ],
    },
    {
      id: "new-leader",
      title: "The new leader",
      controls: [],
      beats: [
        ...show(0.6, "C leads", 1.8, newLeader),
        ...show(1.2, "C sends", 1.2, replaces),
        rest(2.4, wereNot),
        ...show(0.7, "A is back", 1.9, back),
        ...show(0.7, "A is refused", 2.1, refused),
      ],
    },
    {
      id: "old-line",
      title: "A line of an older leader",
      controls: [],
      beats: [
        ...show(0.9, "an old line", 1.7, exception),
        rest(2.4, number3),
        rest(2.3, number4),
        ...show(1, "it is on three", 1.6, sendsOld),
        ...show(0.7, "A is lost again", 1.5, again),
        ...show(0.8, "E can win", 1.8, canWin),
        ...show(1.2, "Bo is replaced", 1.3, goes),
        go(0.8, "once more", own),
        go(0.6, "its own line", own),
        ...show(1, "on three", 1, own),
        ...show(0.9, "E cannot win", 1.7, cannot),
        ...show(0.8, "both are final", 1.8, kim),
        rest(2.6, counts),
        go(1, "free", explore),
      ],
    },
    {
      id: "free",
      title: "Try to win without Bo",
      controls: ["copies", "writer", "asks"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
