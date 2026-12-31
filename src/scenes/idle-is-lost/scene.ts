import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type IdleModel, type IdleParams, LONGER, model } from "./math";
import { OWN_LOADS, START, shotOf } from "./math/film";
import { FRAME, GAPS, type Gaps } from "./math/queue";
import { Overlay } from "./overlay";

type IdleBeat = Beat<IdleParams, IdleModel>;
type Caption = IdleBeat["caption"];

/** The picture goes to a shot, and the time of the disk goes on if there is a new time. */
const go = (duration: number, shot: string, caption: Caption, now?: number): IdleBeat => ({
  duration,
  to: { shot: shotOf(shot), ...(now === undefined ? {} : { now }) },
  caption,
  ease: linear,
});
/** Only the time of the disk goes on. */
const runs = (duration: number, now: number, caption: Caption): IdleBeat => ({
  duration,
  to: { now },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): IdleBeat => ({ duration, caption });
/** The picture changes, and then the person has time to read. */
const show = (move: number, shot: string, stay: number, caption: Caption): IdleBeat[] => [
  go(move, shot, caption),
  rest(stay, caption),
];
/** Beats before a question: the person cannot answer yet. */
const quiet = (beats: readonly IdleBeat[]): IdleBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const twelve = "Twelve requests come to one disk.";
const need = "Each one needs the disk for 10 ms.";
const even = "One comes every 20 ms.";
const half = "The disk is busy half of the time.";
const nobody = "And nobody waits.";

const uneven = "Now the gaps are uneven.";
const same = "But the disk has the same work.";
const does = "Does a request wait now?";
const replyWaits = ({ waits }: IdleModel): string => {
  switch (waits) {
    case "no":
      return "You said no. Let the time run.";
    case "yes":
      return "You said yes. Let the time run.";
    default:
      return "Let the time run.";
  }
};
const isFree = "Here, the disk is free for 25 ms.";
const rush = "Four come in a rush, within 15 ms.";
const last = "The fourth of them waits 15 ms.";
const saved = "But free time cannot be saved.";
const noWork = "The disk had no work at that time.";
const together = "Together, the twelve wait 30 ms.";

const more = "What if each one needs 18 ms?";
const busy = "The disk would be 90% busy.";
const longer = "How much longer is the waiting?";
const replyLonger = ({ longer: said }: IdleModel): string =>
  said === null ? "Let us see." : `You said: ${said.toLowerCase()}.`;
const smaller = "The free places get smaller.";
const join = "One rush runs into the next one.";
const eight = "The waiting is 7.9 times as long.";
const evenAgain = "With even gaps, still nobody waits.";
const alone = "High load alone makes no waits.";
const make = "Uneven gaps or work make them.";

const unevenAgain = "Back to the uneven gaps.";
const here = "238 ms for 12 is about 20 ms each.";
const few = "But twelve requests are few.";
const many = "Now thousands come at random.";
const rushes = "Then some rushes are much longer.";
const near = "At 90%, one waits 81 ms, not 20.";
const doubles = "At 95%, it is more than double.";
const never = "Near 100%, it grows without limit.";
const so = "So a fast answer needs free time.";

const next = "Next, you change load and gaps.";
const explore = ({ own: { gaps, load, waiting, longest, times } }: IdleModel): string => {
  if (gaps === "even") {
    return `Even gaps: nobody waits at ${load}%.`;
  }
  if (gaps === "all at once") {
    return `All at once: the last waits ${longest} ms.`;
  }
  return load === OWN_LOADS.min
    ? `At ${load}%, they wait ${waiting} ms together.`
    : `It is ${times.toFixed(1)} times as long as at ${OWN_LOADS.min}%.`;
};

const WORDS_OF_GAPS = {
  even: "Even",
  uneven: "Uneven",
  "all at once": "All at once",
} as const satisfies Record<Gaps, string>;

/**
 * Why requests wait although the disk has free time: the free time before a rush is gone when the rush
 * comes. The busier the disk is, the more the rushes run into each other. At the end, the person changes
 * the load and the gaps.
 */
export const scene = defineScene<IdleParams, IdleModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    now: { initial: 0 },
    waits: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: does, min: 1, max: 2, options: ["No", "Yes"] },
    },
    longer: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: longer,
        min: 1,
        max: LONGER.length,
        options: [...LONGER],
      },
    },
    load: {
      initial: START.load,
      snap: true,
      control: { kind: "slider", label: "Load, in percent", ...OWN_LOADS },
    },
    gaps: {
      initial: GAPS.indexOf(START.gaps),
      snap: true,
      control: {
        kind: "choice",
        label: "Gaps",
        options: GAPS.map((gaps) => WORDS_OF_GAPS[gaps]),
      },
    },
  },
  steps: [
    {
      id: "even",
      title: "Even gaps",
      controls: [],
      beats: [
        rest(2.2, twelve),
        rest(2.2, need),
        runs(3.4, 160, even),
        runs(1.8, FRAME, half),
        ...show(0.6, "half", 0.8, half),
        ...show(0.6, "nobody waits", 1, nobody),
      ],
    },
    {
      id: "uneven",
      title: "Uneven gaps",
      controls: ["waits"],
      beats: [
        // The time goes back first. Then the requests move.
        ...quiet([
          go(0.4, "back", uneven),
          runs(0.7, 0, uneven),
          ...show(1, "uneven", 0.8, uneven),
          rest(2.1, same),
        ]),
        { ...rest(12, does), ask: "waits" },
        rest(0.6, replyWaits),
        runs(1.8, 45, replyWaits),
        runs(1, 70, isFree),
        ...show(0.6, "free", 1.4, isFree),
        go(0.6, "a rush", rush),
        runs(1.6, 100, rush),
        runs(0.8, 110, last),
        ...show(0.6, "the last one", 1.2, last),
        rest(2.2, saved),
        rest(2.3, noWork),
        go(0.5, "all of them", together),
        runs(1.8, FRAME, together),
        ...show(0.6, "all together", 1.6, together),
      ],
    },
    {
      id: "busier",
      title: "Less free time",
      controls: ["longer"],
      beats: [
        ...quiet([rest(2.1, more), rest(2.1, busy)]),
        { ...rest(12, longer), ask: "longer" },
        rest(1.8, replyLonger),
        ...show(1.8, "70 percent", 0.6, smaller),
        ...show(2, "90 percent", 0.8, join),
        rest(3, eight),
        ...show(1.6, "even again", 1.2, evenAgain),
        rest(2.2, alone),
        rest(2.2, make),
      ],
    },
    {
      id: "many",
      title: "Many requests",
      controls: [],
      beats: [
        ...show(1.4, "uneven again", 0.4, unevenAgain),
        rest(2.4, here),
        rest(2, few),
        go(1.2, "many", many),
        ...show(0.7, "many, 80", 1.1, many),
        rest(2.3, rushes),
        ...show(0.8, "many, 90", 1.6, near),
        ...show(0.8, "many, 95", 1.4, doubles),
        rest(2.3, never),
        rest(2.2, so),
        ...show(1.4, "own", 1.1, next),
      ],
    },
    {
      id: "own",
      title: "Change it",
      controls: ["load", "gaps"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
