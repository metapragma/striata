import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type WaitModel, type WaitParams } from "./math";
import { ANSWERS } from "./math/draw";
import { type Question, shotOf } from "./math/film";
import { Overlay } from "./overlay";

type WaitBeat = Beat<WaitParams, WaitModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: WaitBeat["caption"]): WaitBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: WaitBeat["caption"]): WaitBeat => ({ duration, caption });
/** The time to answer a question. */
const ask = (question: Question, caption: string): WaitBeat => ({
  ...rest(12, caption),
  ask: question,
});
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly WaitBeat[]): readonly WaitBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const two = "Each person must lock two things.";
const oneEach = "Ada has the hat. Ben has the shirt.";
const adaWaits = "Ada needs the shirt too, and waits.";
const free = "The shoes are free, so Ben goes on.";
const benDone = "Ben is done and lets go of both.";
const adaNow = "Now Ada gets the shirt.";
const line = "A line of waiting ends by itself.";

const more = "Again, but now Cem has the shoes.";
const cemWaits = "Cem needs the hat too, and waits.";
const who = "Who can go on now?";
const nobody = ({ said, why }: WaitModel): string =>
  why === null
    ? `${said.who === null ? "Nobody" : "Right, nobody"} can go on.`
    : `Not ${why.person}: ${why.holder} has the ${why.thing}.`;
const ring = "The waiting makes a ring.";
const name = "This is called a deadlock.";

const danWaits = "Dan has the bag, and needs the hat.";
const dan = "Does it help if Dan gives up?";
const still = ({ said }: WaitModel): string =>
  `${said.dan === "No" ? "Right" : "No"}, the ring is still there.`;
const opens = "Ben gives up, and the ring opens.";
const adaCem = "Now Ada goes on, and then Cem.";
const restart = "Ben and Dan start again.";
const lost = "All are done, but two began twice.";

const numbers = "Now each lock has a number.";
const rule = "Rule: take the lower number first.";
const adaTurns = "So Ada takes the shirt first.";
const again = "Can the arrows make a ring now?";
const no = ({ said }: WaitModel): string =>
  `${said.again === "No" ? "Right" : "No"}: all arrows go up now.`;
const back = "No arrow goes down, so no ring.";
const starts = "Ada and Cem take their first lock.";
const hatFree = "The hat is free, so Cem goes on.";
const allEnd = "Then Ada goes on, and then Ben.";

const yours = "Now it is your turn.";
const explore = ({ own }: WaitModel): string => {
  if (!own.touched) {
    return "Click on a person to turn the arrow.";
  }
  return own.stuck ? "A ring: nobody can go on." : "Not all go up, yet there is no ring.";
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
const turn = { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } } as const;

/**
 * Why people can wait for each other without an end. A person stands between the two things
 * that they need: one arm holds the first thing, and the other arm reaches for the second. The
 * same picture then stands on levels, and an arrow that only goes up cannot come back.
 */
export const scene = defineScene<WaitParams, WaitModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    who: answers("who", who),
    dan: answers("dan", dan),
    again: answers("again", again),
    ada: turn,
    ben: turn,
    cem: turn,
  },
  steps: [
    {
      id: "line",
      title: "A line of waiting",
      controls: [],
      beats: [
        rest(2.2, two),
        go(1.4, "one each", oneEach),
        rest(1.4, oneEach),
        go(0.7, "Ada waits", adaWaits),
        rest(1.9, adaWaits),
        go(1.3, "Ben goes on", free),
        rest(1.3, free),
        go(1.2, "Ben is done", benDone),
        rest(1.2, benDone),
        go(1.3, "Ada goes on", adaNow),
        rest(0.7, adaNow),
        go(1.2, "Ada is done", line),
        rest(1.8, line),
      ],
    },
    {
      id: "ring",
      title: "One more person",
      controls: ["who"],
      beats: [
        ...quiet([
          go(1.6, "again", more),
          rest(1, more),
          go(0.7, "Cem waits", cemWaits),
          rest(1.8, cemWaits),
          go(0.5, "ask who", who),
        ]),
        ask("who", who),
        go(0.8, "nobody", nobody),
        rest(2, nobody),
        go(0.8, "ring", ring),
        rest(1.6, ring),
        rest(2, name),
      ],
    },
    {
      id: "up",
      title: "Someone gives up",
      controls: ["dan"],
      beats: [
        ...quiet([go(1.4, "Dan", danWaits), rest(1.4, danWaits), go(0.5, "ask Dan", dan)]),
        ask("dan", dan),
        go(1.2, "Dan gives up", still),
        rest(1.6, still),
        go(1.2, "Ben gives up", opens),
        rest(1.4, opens),
        go(1.1, "Ada takes the shirt", adaCem),
        go(0.9, "Ada lets go", adaCem),
        go(1.1, "Cem takes the hat", adaCem),
        go(0.9, "Cem lets go", adaCem),
        go(1.3, "both again", restart),
        rest(0.5, restart),
        go(1, "all done", lost),
        rest(2.4, lost),
      ],
    },
    {
      id: "order",
      title: "A number for each lock",
      controls: ["again"],
      beats: [
        ...quiet([
          go(1.8, "levels", numbers),
          rest(0.8, numbers),
          rest(2.2, rule),
          go(1.1, "Ada turns", adaTurns),
          rest(1.2, adaTurns),
          go(0.5, "ask again", again),
        ]),
        ask("again", again),
        go(0.5, "all go up", no),
        rest(1.4, no),
        rest(2.2, back),
        go(1.2, "all start", starts),
        rest(1.1, starts),
        rest(1.2, hatFree),
        go(1.1, "Cem has the highest", hatFree),
        go(0.9, "Cem is done", hatFree),
        go(1, "Ada has the highest", allEnd),
        go(0.9, "Ada is done too", allEnd),
        go(1.1, "Ben has both", allEnd),
        go(1, "all done, no ring", allEnd),
        rest(1.8, allEnd),
      ],
    },
    {
      id: "try",
      title: "You turn the arrows",
      controls: ["ada", "ben", "cem"],
      beats: [...quiet([go(1.5, "try", yours)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
