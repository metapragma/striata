import { clockAt } from "../../math/parts";
import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type WakeModel, type WakeParams } from "./math";
import { ANSWERS } from "./math/draw";
import { type Question, shotOf } from "./math/film";
import { LOOK, REPAIRS, STARTS } from "./math/visit";
import { Overlay } from "./overlay";

type WakeBeat = Beat<WakeParams, WakeModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: WakeBeat["caption"]): WakeBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: WakeBeat["caption"]): WakeBeat => ({ duration, caption });
/** The time to answer a question. */
const ask = (question: Question, caption: string): WakeBeat => ({
  ...rest(12, caption),
  ask: question,
});
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly WakeBeat[]): readonly WakeBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const wants = "Ada wants bread.";
const looks = "Ada looks: no bread on the table.";
const sleeps = "So Ada lies down on the bench.";
const brings = "Ben brings bread and wakes Ada.";
const eats = "Ada looks again, and now eats.";

const nextDay = "The next day, Ben comes first.";
const nobody = "Nobody is on the bench to wake.";
const early = `Ada comes at ${clockAt(LOOK)}. Does Ada eat?`;
const isThere = ({ said }: WakeModel): string =>
  said.early === null
    ? "Yes: the bread is still there."
    : `${said.early === "Yes" ? "Right" : "Yes"}, the bread is still there.`;

const third = "A third day. Ada looks: no bread.";
const goes = "Ada goes to the bench. Ben comes.";
const between = "Does Ada eat this time?";
const never = ({ said }: WakeModel): string =>
  `${said.between === "No" ? "Right" : "No"}: Ada sleeps for ever.`;
const old = "The look was before the bread.";
const late = "The sleep was after the wake-up.";

const same = "The same day. The table has a lock.";
const locks = "Ada locks first, and then looks.";
const waits = "Ben needs this lock, and waits.";
const unlock = "When must Ada unlock?";
const oneStep = ({ said }: WakeModel): string =>
  said.unlock === ANSWERS.unlock[0]
    ? "Too early: then the gap is back."
    : `${said.unlock === null ? "Unlock" : "Right,"} in one step with the sleep.`;
const reason = ({ said }: WakeModel): string =>
  said.unlock === ANSWERS.unlock[0]
    ? "Unlock in one step with the sleep."
    : "If not, Ben can come in the gap.";
const finds = "So Ben finds Ada on the bench.";
const wakes = "Ada wakes, locks, looks, and eats.";

const explore = ({ own }: WakeModel): string => {
  if (!own.touched) {
    return "Choose when Ben comes.";
  }
  if (own.when === "after") {
    return "Ben finds Ada on the bench.";
  }
  if (own.repair === "note") {
    return own.when === "before"
      ? "Ada eats. The note of Ben stays."
      : "Ben leaves a note. Ada finds it.";
  }
  if (own.when === "before") {
    return "The bread is there before the look.";
  }
  return own.repair === "lock"
    ? "Ben waits, and finds Ada asleep."
    : "Ben finds nobody. Ada sleeps on.";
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
 * Why a thread can sleep for ever, and what stops it. A look at the table and a sleep on the
 * bench are two moments. The bread stays for a later look, but a wake-up reaches only a person
 * who sleeps already. So nobody may come between the look and the start of the sleep.
 */
export const scene = defineScene<WakeParams, WakeModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    early: answers("early", early),
    between: answers("between", between),
    unlock: answers("unlock", unlock),
    start: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: STARTS.length } },
    repair: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: REPAIRS.length } },
  },
  steps: [
    {
      id: "bench",
      title: "A bench for sleepers",
      controls: [],
      beats: [
        rest(1.4, wants),
        go(0.9, "Ada comes", wants),
        go(0.9, "Ada looks", looks),
        rest(1.7, looks),
        go(1.8, "Ada sleeps", sleeps),
        rest(1, sleeps),
        go(1.2, "Ben comes", brings),
        rest(1.5, brings),
        go(1.2, "Ada eats", eats),
        rest(2.4, eats),
      ],
    },
    {
      id: "early",
      title: "Ben comes early",
      controls: ["early"],
      beats: [
        ...quiet([
          go(1, "next day", nextDay),
          go(0.05, "next day, empty", nextDay),
          go(1.4, "Ben is early", nextDay),
          rest(1, nextDay),
          rest(2.4, nobody),
          go(0.5, "ask early", early),
        ]),
        ask("early", early),
        go(1.4, "bread is there", isThere),
        rest(1.4, isThere),
        go(0.6, "not kept", isThere),
        rest(3, isThere),
      ],
    },
    {
      id: "between",
      title: "A third day",
      controls: ["between"],
      beats: [
        ...quiet([
          go(1, "third day", third),
          go(0.05, "third day, empty", third),
          go(1.5, "no bread yet", third),
          rest(1.2, third),
          go(1.6, "Ben is between", goes),
          rest(1.6, goes),
          go(0.5, "ask between", between),
        ]),
        ask("between", between),
        go(2, "asleep", never),
        rest(1.8, never),
        rest(2.6, old),
        go(0.6, "lost", late),
        rest(3, late),
      ],
    },
    {
      id: "lock",
      title: "A lock around both",
      controls: ["unlock"],
      beats: [
        ...quiet([
          go(1, "same day", same),
          go(0.05, "same day, lock", same),
          rest(1.4, same),
          go(1.5, "Ada locks", locks),
          rest(1.4, locks),
          go(1.3, "Ben waits", waits),
          rest(1.6, waits),
          go(0.5, "ask unlock", unlock),
        ]),
        ask("unlock", unlock),
        go(1, "one step", oneStep),
        rest(1.8, oneStep),
        rest(2.6, reason),
        go(1, "Ben finds Ada", finds),
        rest(1.8, finds),
        go(1.6, "Ada eats again", wakes),
        rest(2.6, wakes),
      ],
    },
    {
      id: "try",
      title: "You choose when Ben comes",
      controls: ["start", "repair"],
      beats: [
        ...quiet([
          go(1, "last day", explore),
          go(0.05, "last day, empty", explore),
          go(1.4, "try", explore),
        ]),
        rest(6, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
