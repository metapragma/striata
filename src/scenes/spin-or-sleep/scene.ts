import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type SpinModel, type SpinParams } from "./math";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { CHANGE, END, LONGEST, PRICE, SHORTEST, TURN } from "./math/run";
import { Overlay } from "./overlay";

type SpinBeat = Beat<SpinParams, SpinModel>;
type Numbers = Partial<Pick<SpinParams, "now" | "need">>;

/** The picture goes to a shot, and the time can go on. The model gives the shot its soft start. */
const go = (
  duration: number,
  shot: string,
  caption: SpinBeat["caption"],
  more: Numbers = {},
): SpinBeat => ({
  duration,
  to: { shot: shotOf(shot), ...more },
  caption,
  ease: linear,
});
/** Only the time goes on. */
const runs = (duration: number, now: number, caption: SpinBeat["caption"]): SpinBeat => ({
  duration,
  to: { now },
  caption,
  ease: linear,
});
/** Ada needs more time, or less. */
const needs = (duration: number, need: number, caption: SpinBeat["caption"]): SpinBeat => ({
  duration,
  to: { need },
  caption,
});
const rest = (duration: number, caption: SpinBeat["caption"]): SpinBeat => ({
  duration,
  caption,
});

const SHORT = 2;
const LONG = 10;
/** A little longer than the spin of the third way: this is its worst case. */
const MIDDLE = PRICE + 1;

const has = "Ada has a lock, for 2 ms more.";
const ben = "Ben needs it now, on CPU 2.";
const spins = "Ben can spin until Ada lets go.";
const goesIn = "Ada lets go. Ben is in at once.";
const spinCost = "So CPU 2 lost only 2 ms.";

const sleeps = "Or Ben sleeps, and must wake up.";
const sleepCost = "To fall asleep and wake up: 4 ms.";
const spinWins = "For a short wait, the spin wins.";

const what = "But what if the wait is long?";
const longer = "Now Ada needs 10 ms more.";
const ask = "Should Ben spin, or sleep?";
const reply = ({ start }: SpinModel): string =>
  start === 1 ? "No, sleep: it costs 4 ms again." : "Sleep: it costs only 4 ms again.";
const music = "Meanwhile, the music has CPU 2.";
const ten = "A spin costs as much as the wait.";

const one = "Now Ada and Ben share one CPU.";
const noCpu = "Ada has the lock, but not the CPU.";
const cannot = "Ben spins, so Ada cannot let go.";
const late = "Ben spins for a full turn: 10 ms.";
const soon = "If Ben sleeps, Ada can go on.";

const who = "But how long will Ada need?";
const first = "First spin for 4 ms, then sleep.";
const short = "A short wait costs only the spin.";
const both = "Spin, sleep and wake cost 8 ms.";
const alone = "Here, the spin alone costs 10 ms.";
const twice = "It costs at most 2 times the best.";

const explore = ({ need, lost }: SpinModel): string =>
  need === MIDDLE
    ? "Give Ada less time, or more."
    : lost.spin === lost.sleep
      ? "Here, all cost the same: 4 ms."
      : lost.spin < lost.sleep
        ? `Here it is best to spin: ${lost.spin} ms.`
        : `Here it is best to sleep: ${lost.sleep} ms.`;

/**
 * Two ways to wait for a lock, one below the other, at the same time. The spin is as long as the
 * wait, and the sleep has a fixed price. Then both threads share one CPU, and the spin itself
 * makes the wait longer. At the end, a mix of both ways is never far from the best one.
 */
export const scene = defineScene<SpinParams, SpinModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    now: { initial: 0 },
    need: { initial: SHORT, control: { kind: "direct", min: SHORTEST, max: LONGEST } },
    start: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
  },
  steps: [
    {
      id: "spin",
      title: "Ben spins",
      controls: [],
      beats: [
        rest(3, has),
        go(0.8, "Ben comes", ben),
        rest(2, ben),
        go(0.6, "Ben spins", spins, { now: 0.4 }),
        runs(3, SHORT, spins),
        go(0.6, "Ben is in", goesIn, { now: SHORT + 0.4 }),
        runs(1.4, SHORT + CHANGE, goesIn),
        rest(1, goesIn),
        go(0.6, "price of a spin", spinCost, { now: END }),
        rest(2.2, spinCost),
      ],
    },
    {
      id: "sleep",
      title: "Ben sleeps",
      controls: [],
      beats: [
        go(0.6, "clear", sleeps),
        runs(0.05, 0, sleeps),
        go(0.8, "Ben sleeps", sleeps),
        runs(3.6, 7, sleeps),
        go(0.6, "price of a sleep", sleepCost, { now: END }),
        rest(3.2, sleepCost),
        go(0.6, "spin wins", spinWins),
        rest(2.4, spinWins),
      ],
    },
    {
      id: "longer",
      title: "A long wait",
      controls: ["start"],
      beats: [
        ...[
          go(0.6, "long wait", what),
          rest(1.4, what),
          go(0.6, "clear again", longer),
          runs(0.05, 0, longer),
          go(1.6, "more time", longer, { need: LONG }),
          rest(1, longer),
          go(0.6, "ask", ask),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, ask), ask: "start" as const },
        go(0.6, "both run", reply),
        runs(4.4, LONG + CHANGE + 2, reply),
        go(0.6, "sums", reply, { now: END }),
        rest(1.6, reply),
        go(0.6, "music", music),
        rest(2.8, music),
        go(0.6, "ten lost", ten),
        rest(2.6, ten),
      ],
    },
    {
      id: "one",
      title: "Only one CPU",
      controls: [],
      beats: [
        go(0.6, "away", one),
        runs(0.05, 0, one),
        go(0.8, "one CPU", one),
        rest(1.6, one),
        go(0.6, "Ada has no CPU", noCpu, { now: 0.6 }),
        runs(1, CHANGE, noCpu),
        rest(1.8, noCpu),
        go(0.6, "Ada cannot let go", cannot, { now: CHANGE + 1 }),
        runs(3.4, CHANGE + TURN, cannot),
        rest(0.6, cannot),
        go(0.6, "free late", late, { now: CHANGE + TURN + 1 }),
        runs(1.4, END, late),
        go(0.6, "late number", late),
        rest(1.6, late),
        go(0.8, "one CPU again", soon),
        runs(0.05, 0, soon),
        go(0.6, "Ada goes on", soon, { now: 0.6 }),
        runs(4.6, END, soon),
        go(0.6, "free soon", soon),
        rest(2, soon),
      ],
    },
    {
      id: "both",
      title: "Nobody knows",
      controls: [],
      beats: [
        go(0.6, "away again", who),
        { duration: 0.05, to: { need: MIDDLE, now: 0 }, caption: who, ease: linear },
        go(0.8, "who knows", who),
        rest(2, who),
        go(0.6, "first spin", first),
        runs(3.2, MIDDLE, first),
        go(0.6, "then sleep", both, { now: MIDDLE + 0.6 }),
        runs(3, PRICE + PRICE + CHANGE, both),
        go(0.6, "both prices", both, { now: END }),
        rest(1.8, both),
        go(1.4, "short wait", short, { need: SHORT }),
        rest(2, short),
        go(1.6, "all three", alone, { need: LONG }),
        rest(2.4, alone),
        needs(1.2, MIDDLE, twice),
        go(0.6, "at most two times", twice),
        rest(3.6, twice),
      ],
    },
    {
      id: "try",
      title: "Your turn",
      controls: ["need"],
      beats: [{ ...go(0.2, "own", explore), controls: [] }, rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
