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

const five = "Five machines should keep one list.";
const leads = "E leads. It writes each new line.";
const writes = "It writes three new lines.";
const lostE = "Then E is lost, before it sends.";
const chooseA = "The others choose A as leader 2.";
const higher = "Each leader gets a higher number.";
const sends = "A writes Bo. Two others get it.";
const keeps = "A line keeps its leader's number.";

const lostA = "Now A is lost, and E is back.";
const which = "Which machine can lead next?";
const reply = ({ next }: FinalModel): string => {
  if (next === null) {
    return "Let us try each one.";
  }
  const { machine, canLead } = next;
  return canLead ? `Yes, ${machine} can. See why.` : `You chose ${machine}. Let us try.`;
};
const oneVote = "In each try, each has one vote.";
const needs = "To win, three of five say yes.";
const asksE = "E has the longest list. It asks.";
const lastIs1 = "But its last number is only 1.";
const older = "Nobody votes for an older list.";
const notEnough = "E gets two votes. Not enough.";
const onlyD = "D gets only its own vote.";
const equal = "E and D end with 1: length counts.";
const four = "C gets four votes. B would, too.";

const both = "B and C can win. Both have Bo.";
const threeHave = "Three have Bo. Only two do not.";
const oneOfThese = "Nobody wins without one of these.";
const sayNo = "They say no: 2 is newer than 1.";
const eachNext = "So each next leader has Bo.";
const final = "Nobody can replace it. It is final.";
const once = "Bo is final once three have it.";

const newLeader = "Say C wins. It is leader 3.";
const replaces = "Its list replaces the others.";
const wereNot = "Eli, Lea and Max were not final.";
const refused = "A is back, but 3 is newer than 2.";

const another = "Another story: only two have Bo.";
const leader3 = "A is lost. E is leader 3.";
const writesSam = "E writes Sam. Then E is lost, too.";
const leader4 = "A is back, and is leader 4 now.";
const sendsOld = "It sends Bo. Now three have it.";
const isFinal = "Is Bo final now?";
const again = "A is lost again, and E is back.";
const canWin = "Sam 3 is newer than Bo 2. E wins.";
const goes = "E replaces Bo. It was not final.";

const ownLine = "Again. Leader 4 adds its own line.";
const threeKim = "Three have Kim, with number 4.";
const cannot = "If A is lost now, E cannot win.";
const kim = "Kim is final, and Bo with it.";
const needs4 = "Leader 4 needs a 4 on three lists.";
const olderWait = "Until then, older lines must wait.";
const first = "Now back to the first story.";

const explore = ({ own: result }: FinalModel): string => {
  if (result === null) {
    return "Click a machine. Can it win?";
  }
  const { machine, votes, canLead, hasBo } = result;
  const gets = `${machine} gets ${votes} ${votes === 1 ? "vote" : "votes"}`;
  if (!canLead) {
    return `${gets}. This is not enough.`;
  }
  return hasBo ? `${gets}. It wins with Bo.` : `${gets}. It can replace Bo.`;
};

const WORDS_OF_WRITER = {
  "this leader": "Leader 2: it wrote Bo",
  "an older leader": "Leader 4: Bo is older",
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
        // On all five, a line of an older leader is safe too, but no leader counts it.
        max: MACHINES.length - 1,
        step: 1,
      },
    },
    writer: {
      initial: WRITERS.indexOf(START.writer),
      snap: true,
      control: {
        kind: "choice",
        label: "The last leader",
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
        rest(2.4, five),
        ...show(0.6, "E leads", 1.9, leads),
        ...show(1.2, "E writes", 0.7, writes),
        ...show(0.7, "E is lost", 1.7, lostE),
        ...show(0.6, "A leads", 1.9, chooseA),
        rest(2.2, higher),
        go(0.7, "A writes", sends),
        ...show(1.1, "A sends", 1.1, sends),
        rest(2.2, keeps),
      ],
    },
    {
      id: "vote",
      title: "The leader is lost",
      controls: ["next"],
      beats: [
        ...quiet([...show(0.8, "A is lost", 1.6, lostA), go(0.4, "the question", which)]),
        { ...rest(8, which), ask: "next" },
        ...show(0.4, "answered", 1.7, reply),
        rest(2.1, oneVote),
        rest(2, needs),
        ...show(0.6, "E asks", 1.7, asksE),
        rest(2, lastIs1),
        ...show(0.8, "E gets votes", 1.7, older),
        rest(2, notEnough),
        ...show(0.8, "D gets votes", 1.6, onlyD),
        rest(2.2, equal),
        ...show(0.8, "C gets votes", 1.9, four),
      ],
    },
    {
      id: "why",
      title: "Why the line is safe",
      controls: [],
      beats: [
        ...show(0.8, "both have Bo", 1.6, both),
        ...show(0.6, "three have Bo", 1.9, threeHave),
        rest(2.2, oneOfThese),
        ...show(0.8, "they say no", 1.7, sayNo),
        rest(1.9, eachNext),
        ...show(0.8, "Bo is final", 1.5, final),
        rest(2.1, once),
      ],
    },
    {
      id: "new-leader",
      title: "The new leader",
      controls: [],
      beats: [
        ...show(0.6, "C leads", 1.7, newLeader),
        ...show(1.2, "C sends", 1.1, replaces),
        rest(2.1, wereNot),
        ...show(0.8, "A is refused", 1.7, refused),
      ],
    },
    {
      id: "old-line",
      title: "A line of an older leader",
      controls: [],
      beats: [
        ...show(0.9, "another story", 1.7, another),
        ...show(0.7, "E is leader 3", 1.3, leader3),
        go(0.6, "E writes Sam", writesSam),
        ...show(0.6, "both are lost", 1.1, writesSam),
        ...show(0.7, "A is leader 4", 1.6, leader4),
        ...show(1, "it is on three", 1.2, sendsOld),
        rest(1.5, isFinal),
        ...show(0.7, "A is lost again", 1.5, again),
        ...show(0.8, "E can win", 1.6, canWin),
        ...show(1.2, "Bo is replaced", 1.2, goes),
      ],
    },
    {
      id: "own-line",
      title: "When an older line is final",
      controls: [],
      beats: [
        go(0.8, "once more", ownLine),
        ...show(0.6, "its own line", 1.3, ownLine),
        ...show(1, "on three", 1.2, threeKim),
        ...show(0.9, "E cannot win", 1.6, cannot),
        ...show(0.8, "both are final", 1.5, kim),
        rest(2.2, needs4),
        rest(2.2, olderWait),
        ...show(1, "free", 0.9, first),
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
