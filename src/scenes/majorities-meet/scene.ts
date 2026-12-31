import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type MeetModel, type MeetParams, model } from "./math";
import { COPIES } from "./math/copies";
import { shotOf } from "./math/film";
import { Overlay } from "./overlay";

type MeetBeat = Beat<MeetParams, MeetModel>;
type Caption = MeetBeat["caption"];

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): MeetBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): MeetBeat => ({ duration, caption });
/** The picture changes, and then the person has time to read. */
const show = (move: number, shot: string, stay: number, caption: Caption): MeetBeat[] => [
  go(move, shot, caption),
  rest(stay, caption),
];
/** Beats before a question: the person cannot answer yet. */
const quiet = (beats: readonly MeetBeat[]): MeetBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const ada = ({ old }: MeetModel): string => `Pilot Ada lives in ${old}.`;
const five = "Five machines store this fact.";
const canFail = "One can fail. Four still have it.";
const moves = ({ new: now }: MeetModel): string => `Then Ada moves to ${now}.`;
const writeOne = "Let a write need only one copy.";
const stillOld = ({ old }: MeetModel): string => `Then a reader can still get ${old}.`;
const writeAll = "So write all five?";
const anyCopy = "Then a reader needs only one.";
const stops = "If one is lost, it cannot finish.";

const half = "Write a majority: more than half.";
const onTwo = ({ tooFew, copies }: MeetModel): string =>
  `On ${tooFew} of ${copies}, it is not finished.`;
const early = "Until then, a reader may miss it.";
const onThree = ({ majority, copies }: MeetModel): string =>
  `On ${majority} of ${copies}, it is finished.`;
const asks = "A reader asks three, too.";
const canIt = ({ old }: MeetModel): string => `Can the reader get only ${old}?`;

const reply = ({ onlyOld }: MeetModel): string => {
  switch (onlyOld) {
    case "yes":
      return "No, it cannot. See why.";
    case "no":
      return "Right, it cannot. See why.";
    default:
      return "It cannot. See why.";
  }
};
const twoOld = "Only two are old. Take them.";
const third = ({ new: now }: MeetModel): string => `The third one must have ${now}.`;
const places = "Put the machines in another order.";
const left = "The write has three from the left.";
const right = "The read has three from the right.";
const noRoom = "Three and three do not fit in five.";
const always = "So two majorities always meet.";

const which = ({ old, new: now }: MeetModel): string => `${old} or ${now}: which one is right?`;
const numbers = "Each write gets the next number.";
const largest = "The largest number is the newest.";
const noVote = "Do not count. The largest wins.";
const nextWrite = ({ next }: MeetModel): string => `Then Ada moves to ${next}.`;
const asksFirst = "The new write asks three first.";
const waits = "It locks them. Other writes wait.";
const takesNext = ({ largest: found, following }: MeetModel): string =>
  `The largest is ${found}. So it writes ${following}.`;

const twoOff = "Two machines are off.";
const works = "Three are left, and that is enough.";
const threeOff = "Three off: reads and writes wait.";
const knowNot = ({ next }: MeetModel): string => `The two left do not know of ${next}.`;
const count = "Two of five is not more than half.";

const lessRead = ({ new: now }: MeetModel): string => `Back to ${now}. Now read only two.`;
const missed = ({ new: now }: MeetModel): string => `These two miss ${now}.`;
const moreWritten = "Then write four.";
const meetsAgain = "Four and two always meet.";
const rule = "The sum must be more than five.";
const twoWrites = "Two writes must meet: one waits.";
const quorum = "Such groups are called quorums.";

const explore = ({ copies, new: now, own }: MeetModel): string => {
  const { written, read, canMiss } = own;
  if (read === 0) {
    return written === copies ? `Now each copy has ${now}.` : `Click three old copies, if you can.`;
  }
  return `Write ${written}, read ${read}: ${canMiss ? "this can miss." : "it cannot miss."}`;
};

const PICK = { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } } as const;
const PICKS = ["read1", "read2", "read3", "read4", "read5"] as const;

/**
 * Why a reader finds the last finished write. There are not enough old copies for a
 * majority. The strips show the reason, and the numbers show which copy is the newest
 * one. At the end, the person tries to read only old copies.
 */
export const scene = defineScene<MeetParams, MeetModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    onlyOld: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Can the reader get only Oslo?",
        min: 1,
        max: 2,
        options: ["Yes", "No"],
      },
    },
    write: {
      initial: 3,
      snap: true,
      control: { kind: "slider", label: "Copies written", min: 1, max: COPIES.length, step: 1 },
    },
    read1: PICK,
    read2: PICK,
    read3: PICK,
    read4: PICK,
    read5: PICK,
  },
  steps: [
    {
      id: "one-or-all",
      title: "Write one copy, or all",
      controls: [],
      beats: [
        rest(2.2, ada),
        rest(2.1, five),
        ...show(0.7, "one is off", 1.6, canFail),
        ...show(0.6, "again on", 1.2, moves),
        ...show(1, "write one", 1.4, writeOne),
        ...show(0.9, "write one, read", 1.8, stillOld),
        go(0.5, "one, again", writeAll),
        ...show(0.8, "write all", 0.9, writeAll),
        ...show(0.9, "write all, read", 1.6, anyCopy),
        go(0.6, "before it", stops),
        ...show(1, "all but one", 1.7, stops),
      ],
    },
    {
      id: "majority",
      title: "More than half",
      controls: ["onlyOld"],
      beats: [
        ...quiet([
          go(0.7, "majority", half),
          rest(1.5, half),
          go(0.7, "on one", onTwo),
          ...show(0.7, "on two", 1.4, onTwo),
          ...show(0.9, "on two, read", 1.6, early),
          go(0.6, "on two, again", early),
          ...show(0.8, "on three", 1.8, onThree),
          ...show(0.6, "the question", 1.5, asks),
        ]),
        { ...rest(12, canIt), ask: "onlyOld" },
        rest(1.8, reply),
        go(0.8, "try one", twoOld),
        ...show(0.8, "try two", 1.2, twoOld),
        ...show(0.9, "try three", 2, third),
      ],
    },
    {
      id: "why",
      title: "Why they must meet",
      controls: [],
      beats: [
        go(0.9, "why", places),
        ...show(2.2, "apart", 0.4, places),
        ...show(1, "left strip", 1.4, left),
        ...show(1, "both strips", 1.4, right),
        ...show(0.6, "the sum", 2, noRoom),
        ...show(0.8, "they meet", 2, always),
      ],
    },
    {
      id: "which",
      title: "Which copy is the newest?",
      controls: [],
      beats: [
        ...show(0.6, "strips away", 1.6, which),
        ...show(0.8, "numbers", 1.4, numbers),
        ...show(0.8, "largest", 1.5, largest),
        rest(2.1, noVote),
        ...show(0.6, "next", 1, nextWrite),
        ...show(0.9, "next, reads", 1.2, asksFirst),
        ...show(0.5, "next, locks", 1.7, waits),
        ...show(1.2, "next, writes", 1.6, takesNext),
      ],
    },
    {
      id: "off",
      title: "Machines that are off",
      controls: [],
      beats: [
        ...show(0.8, "two are off", 1, twoOff),
        ...show(0.9, "two are off, read", 1.6, works),
        go(0.7, "two are off, again", threeOff),
        ...show(0.7, "three are off", 1.7, threeOff),
        rest(2.2, knowNot),
        rest(2.2, count),
      ],
    },
    {
      id: "sizes",
      title: "Other sizes",
      controls: [],
      beats: [
        ...show(0.9, "sizes", 1.3, lessRead),
        ...show(0.9, "read two", 2, missed),
        ...show(0.9, "write four", 0.8, moreWritten),
        ...show(0.9, "write four, read two", 1.8, meetsAgain),
        rest(2.2, rule),
        rest(2.3, twoWrites),
        rest(2.2, quorum),
        go(0.9, "free", explore),
      ],
    },
    {
      id: "free",
      title: "Try to miss it",
      controls: ["write", ...PICKS],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
