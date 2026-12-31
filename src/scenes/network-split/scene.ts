import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, type SplitModel, type SplitParams } from "./math";
import { START, shotOf } from "./math/film";
import { MACHINES, RULES, type Rule } from "./math/split";
import { Overlay } from "./overlay";

type SplitBeat = Beat<SplitParams, SplitModel>;
type Caption = SplitBeat["caption"];

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): SplitBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): SplitBeat => ({ duration, caption });
/** The picture changes, and then the person has time to read. */
const show = (move: number, shot: string, stay: number, caption: Caption): SplitBeat[] => [
  go(move, shot, caption),
  rest(stay, caption),
];
/** Beats before a question: the person cannot answer yet. */
const quiet = (beats: readonly SplitBeat[]): SplitBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const ada = ({ old }: SplitModel): string => `Pilot Ada lives in ${old}.`;
const five = "Five machines store this fact.";
const breaks = "A cut breaks the network in two.";
const noMessage = "All five work. No message crosses.";
const moves = ({ new: now }: SplitModel): string => `Then Ada moves to ${now}.`;
const canWrite = "The left side writes it.";
const reader = "A reader asks the right side.";
const what = "What should the right side say?";

const reply = ({ say, old, new: now }: SplitModel): string => {
  switch (say) {
    case old:
      return `You said ${old}. Let us test it.`;
    case now:
      return `You said ${now}. Can it know that?`;
    case "no answer":
      return "You said: no answer. Let us see.";
    default:
      return "Let us test each answer.";
  }
};
const nothing = "Since the cut, it hears nothing.";
const perhaps = ({ new: now }: SplitModel): string => `Perhaps ${now} was written there.`;
const orNobody = "Or perhaps nobody wrote.";
const same = "On the right, both look the same.";
const saysSame = "So it says the same in both.";

const sayOld = ({ old }: SplitModel): string => `${old}: old above, newest below.`;
const sayNew = ({ new: now }: SplitModel): string => `${now}: newest above, wrong below.`;
const sayNothing = "No answer: never wrong, no help.";
const refuse = "The left could refuse the write.";
const thenOld = ({ old }: SplitModel): string => `Then ${old} is the newest in both.`;
const aNo = "But now the writer gets a no.";
const so = "So: refuse, or risk an old answer.";
const noBetter = "In a cut, no program avoids both.";

const eachSide = "Some systems never refuse.";
const writeBoth = "They may also write on both sides.";
const twoValues = "Now there are two new values.";
const merge = "Later, somebody must merge them.";
const majority = "Others go on only with a majority.";
const count = "Three of five go on. Two refuse.";
const wait = "Endless waiting is also no answer.";
const repaired = "Then the network works again.";
const all = ({ new: now }: SplitModel): string => `The two old copies get ${now}.`;
const free = "Now all can say the newest.";
const cap = "This is called the CAP theorem.";
const comes = "Nobody can choose to have no cut.";
const again = "Once more from the start.";
const firstCut = "First the cut, then the write.";

const explore = ({ own, machines, old, new: now }: SplitModel): string => {
  const { isStart, isCut, reached, isDone, asked } = own;
  if (isStart) {
    return "Click a line to move the cut.";
  }
  if (asked === null) {
    if (!isCut) {
      return `No cut: ${now} reaches all ${machines}.`;
    }
    return isDone
      ? `${now} reaches only ${reached} of ${machines}. Ask one.`
      : `Only ${reached} of ${machines}: the write is refused.`;
  }
  const { says, here, isNewest } = asked;
  if (says === null) {
    return `Only ${here} of ${machines} ${here === 1 ? "is" : "are"} here: no answer.`;
  }
  if (!isDone) {
    return `${old} is newest: ${now} was refused.`;
  }
  return `It says ${says}. This is ${isNewest ? "the newest" : "old"}.`;
};

const WORDS_OF_RULE = {
  "each side": "Each side",
  majority: "Only a majority",
} as const satisfies Record<Rule, string>;

/**
 * Why a cut of the network makes a system choose: the side that is cut off sees the same
 * in two pasts, so each answer fits only one of them. At the end, the person moves the
 * cut, chooses the rule and asks a machine.
 */
export const scene = defineScene<SplitParams, SplitModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    say: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: what,
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS.map((say) => (say === "no answer" ? "No answer" : say)),
      },
    },
    cut: {
      initial: START.cut,
      snap: true,
      control: { kind: "direct", min: 0, max: MACHINES.length - 1 },
    },
    rule: {
      initial: RULES.indexOf(START.rule),
      snap: true,
      control: {
        kind: "choice",
        label: "Who goes on?",
        options: RULES.map((rule) => WORDS_OF_RULE[rule]),
      },
    },
    asked: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: MACHINES.length },
    },
  },
  steps: [
    {
      id: "cut",
      title: "The network breaks",
      controls: ["say"],
      beats: [
        ...quiet([
          rest(2.1, ada),
          rest(2, five),
          ...show(1, "cut", 1.2, breaks),
          rest(2.4, noMessage),
          ...show(0.6, "asks to write", 1.3, moves),
          ...show(0.9, "written", 1.3, canWrite),
          ...show(0.8, "a reader", 1.3, reader),
        ]),
        { ...rest(12, what), ask: "say" },
        rest(2.2, reply),
      ],
    },
    {
      id: "view",
      title: "What this side can know",
      controls: [],
      beats: [
        ...show(0.8, "covered", 1.7, nothing),
        ...show(0.8, "perhaps Rome", 1.4, perhaps),
        ...show(1.1, "perhaps nobody", 1.2, orNobody),
        ...show(0.8, "the same", 1.8, same),
        rest(2.1, saysSame),
      ],
    },
    {
      id: "test",
      title: "Test each answer",
      controls: [],
      beats: [
        ...show(0.8, "say Oslo", 2.4, sayOld),
        ...show(0.8, "say Rome", 2.4, sayNew),
        ...show(0.8, "say nothing", 2.2, sayNothing),
        ...show(1, "refuse the write", 1.5, refuse),
        rest(2.4, thenOld),
        rest(2.1, aNo),
        ...show(0.9, "the risk", 1.9, so),
        rest(2.3, noBetter),
        rest(2.1, cap),
      ],
    },
    {
      id: "choice",
      title: "Two ways to live with it",
      controls: [],
      beats: [
        go(1.2, "one row", eachSide),
        ...show(0.8, "both answer", 1.4, eachSide),
        ...show(0.9, "both write", 1.6, writeBoth),
        rest(2, twoValues),
        rest(2.2, merge),
        ...show(1, "a majority", 1.6, majority),
        rest(2.2, count),
        rest(2.4, wait),
      ],
    },
    {
      id: "repair",
      title: "After the repair",
      controls: [],
      beats: [
        ...show(1, "repaired", 1.1, repaired),
        ...show(0.9, "all equal", 1.2, all),
        rest(2.4, free),
        rest(2.4, comes),
        ...show(0.8, "again", 1.1, again),
        go(0.8, "again, cut", firstCut),
        ...show(0.8, "free", 0.9, firstCut),
      ],
    },
    {
      id: "free",
      title: "Move the cut",
      controls: ["cut", "rule", "asked"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
