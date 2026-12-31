import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type NobodyModel, type NobodyParams } from "./math";
import { LAST_MOMENT, shotOf } from "./math/film";
import { Overlay } from "./overlay";

type NobodyBeat = Beat<NobodyParams, NobodyModel>;
type Caption = NobodyBeat["caption"];

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): NobodyBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): NobodyBeat => ({ duration, caption });
/** The picture changes, and then the person has time to read. */
const show = (move: number, shot: string, stay: number, caption: Caption): NobodyBeat[] => [
  go(move, shot, caption),
  rest(stay, caption),
];
/** Beats before a question: the person cannot answer yet. */
const quiet = (beats: readonly NobodyBeat[]): NobodyBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const trip = "Three machines book one trip.";
const all = "All commit, or all abort.";
const decides = "A fourth one decides: the desk.";
const asks = "It asks: can you commit?";
const promise = "Each writes a promise on its disk.";
const bound = "So each must obey the desk now.";
const says = "Then all three say yes.";
const writes = "Only now can it write commit.";
const final = "What it has written is final.";
const tells = "Then it tells the others.";

const lost = "But what if it is lost before that?";
const only = "They compare: promises, no result.";
const what = "What can these three do now?";
const reply = ({ act }: NobodyModel): string => {
  switch (act) {
    case "abort":
      return "You said abort. Let us test it.";
    case "commit":
      return "You said commit. Let us test it.";
    case "wait":
      return "Yes, they must wait. See why.";
    default:
      return "Let us test each action.";
  }
};

const wrote = "One desk. What did it write before?";
const nothing = "Perhaps nothing: it can still abort.";
const commit = "Perhaps commit, and told nobody.";
const abort = "Perhaps abort, if a yes came late.";
const same = "To them, these pasts look the same.";

const abortNow = "So abort now?";
const breaksOne = "If it wrote commit, that is wrong.";
const commitNow = "So commit now?";
const breaksTwo = "Unsafe if it wrote abort or nothing.";
const wait = "No action is safe. They must wait.";
const locks = "Their data stays locked for others.";
const back = "They wait until the desk is back.";

const without = "What if one has not promised?";
const noCommit = "Then the desk wrote no commit.";
const canAbort = "So they can abort.";
const withResult = "Or what if one has the result?";
const onePast = "Then only one past is left.";
const follow = "So the others follow it.";

const time = "One desk: when must they wait?";
const direction = "Time goes from left to right.";
const before = "Lost early: one has not promised.";
const after = "Lost late: one has the result.";
const between = "All promised, nobody alive knows.";
const explore = ({ own }: NobodyModel): string => {
  switch (own) {
    case "abort":
      return "Not all have promised: abort.";
    case "commit":
      return "Somebody has the result: commit.";
    case "wait":
      return "All promised, no result: wait.";
    default:
      return "Click a moment to lose the desk.";
  }
};

const group = "The cure: five desks, not one.";
const enough = "On more than half, it is final.";
const twoLost = "Two are lost. One still knows.";
const again = "The living desks write it again.";
const goOn = "With three desks, the trip goes on.";

/**
 * Why three healthy machines must wait for one that is lost. What they have written
 * agrees with three pasts of the lost machine, and no action is right in all of them.
 * The person says what they can do, and the scene tests each action. At the end, the
 * person moves the moment of the loss.
 */
export const scene = defineScene<NobodyParams, NobodyModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    act: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "What can these three machines do?",
        min: 1,
        max: 3,
        options: ["Abort", "Commit", "Wait"],
      },
    },
    moment: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: LAST_MOMENT },
    },
  },
  steps: [
    {
      id: "all-or-none",
      title: "First ask, then decide",
      controls: [],
      beats: [
        rest(2.4, trip),
        rest(2.2, all),
        ...show(0.8, "the desk", 1.6, decides),
        ...show(0.9, "it asks", 1, asks),
        ...show(0.8, "promises", 1.6, promise),
        rest(2.3, bound),
        ...show(0.9, "all say yes", 0.8, says),
        ...show(0.8, "it decides", 1.5, writes),
        rest(2, final),
        go(0.8, "it tells", tells),
        ...show(0.8, "all commit", 1.2, tells),
      ],
    },
    {
      id: "lost",
      title: "The desk is lost",
      controls: ["act"],
      beats: [
        ...quiet([
          ...show(1.2, "lost", 1.2, lost),
          ...show(0.9, "still there", 1.6, only),
          rest(1.2, what),
        ]),
        { ...rest(12, what), ask: "act" },
        rest(1.8, reply),
      ],
    },
    {
      id: "pasts",
      title: "What the desk can have written",
      controls: [],
      beats: [
        ...show(1.2, "pages", 1.2, wrote),
        ...show(0.8, "perhaps nothing", 1.6, nothing),
        ...show(0.8, "perhaps commit", 1.6, commit),
        ...show(0.8, "perhaps abort", 1.6, abort),
        rest(2.3, same),
      ],
    },
    {
      id: "test",
      title: "Test each action",
      controls: [],
      beats: [
        ...show(0.8, "abort now", 0.6, abortNow),
        ...show(0.8, "abort, tested", 1.8, breaksOne),
        ...show(0.8, "commit now", 0.6, commitNow),
        ...show(0.8, "commit, tested", 2.1, breaksTwo),
        ...show(0.9, "wait", 1.8, wait),
        ...show(0.6, "locks", 1.8, locks),
        go(1.2, "the desk is back", back),
        go(0.8, "it tells again", back),
        ...show(0.8, "all know", 0.8, back),
      ],
    },
    {
      id: "safe",
      title: "When they need not wait",
      controls: [],
      beats: [
        ...show(1.2, "one without", 1.2, without),
        ...show(0.8, "no commit", 1.4, noCommit),
        ...show(0.8, "abort is safe", 1.4, canAbort),
        ...show(1, "one with", 1, withResult),
        ...show(0.8, "one past", 1.2, onePast),
        ...show(0.8, "commit is safe", 1.4, follow),
      ],
    },
    {
      id: "group",
      title: "A group as the desk",
      controls: [],
      beats: [
        go(1, "one desk again", group),
        ...show(1.2, "five desks", 0.8, group),
        ...show(0.8, "three write", 1.6, enough),
        ...show(0.8, "two are lost", 1.8, twoLost),
        ...show(0.8, "three again", 1.4, again),
        go(0.8, "the group tells", goOn),
        ...show(0.8, "the end", 1.4, goOn),
      ],
    },
    {
      id: "when",
      title: "When must they wait?",
      controls: [],
      beats: [
        ...show(1.6, "time", 0.8, time),
        rest(2, direction),
        ...show(0.8, "before", 1.8, before),
        ...show(0.9, "after", 1.8, after),
        ...show(0.9, "between", 2.2, between),
        go(0.6, "click, away", explore),
        go(0.05, "click", explore),
      ],
    },
    {
      id: "free",
      title: "Lose the desk",
      controls: ["moment"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
