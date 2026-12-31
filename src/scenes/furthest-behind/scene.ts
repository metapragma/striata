import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type FairModel, type FairParams, model } from "./math";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { LARGEST_SHARE, OWN_END, PAUSE, PLAIN_END, SHARES, STORY_END, TOGETHER } from "./math/run";
import { Overlay } from "./overlay";

type FairBeat = Beat<FairParams, FairModel>;

/**
 * The picture goes to a shot, and the time can go on. The model gives the shot its soft start. The first
 * shot of a step comes fast: a person who goes to a step stands still just after its start.
 */
const go = (
  duration: number,
  shot: string,
  caption: FairBeat["caption"],
  now?: number,
): FairBeat => ({
  duration,
  to: { shot: shotOf(shot), ...(now === undefined ? {} : { now }) },
  caption,
  ease: linear,
});
/** Only the time goes on. */
const runs = (duration: number, now: number, caption: FairBeat["caption"]): FairBeat => ({
  duration,
  to: { now },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: FairBeat["caption"]): FairBeat => ({
  duration,
  caption,
});

const three = "Three jobs want the CPU.";
const shares = "Their shares are 3, 2 and 1.";

const count = "So we count each job's minutes.";
const smallest = "The smallest count goes next.";
const same = "But then all jobs get the same.";
const less = "So one minute counts 2, 3 or 6.";

const still = "The smallest count still goes next.";
const ask = "Who goes next?";
const reply = ({ who }: FairModel): string =>
  who === 2 ? "No: the game is furthest behind." : "The game: it is furthest behind.";
const third = "So the game gets one more minute.";
const six = "All are at 6, after 3, 2 and 1 min.";
const close = "The counts stay close together.";

const pause = "Now the game makes a pause.";
const two = "The two others share the CPU.";
const back = "The game comes back, far behind.";
const alone = "So it gets the CPU alone.";
const wait = "For 6 minutes, the others wait.";

const again = "Once more: the game comes back.";
const better = "Better: it moves up to the others.";
const all = "Now all get their shares again.";
const price = "But the pause is not paid back.";

const explore = ({ own }: FairModel): string =>
  !own.touched
    ? "Click a name: its share changes."
    : own.minute === 0
      ? "All start at 0: the game goes first."
      : own.together
        ? "Equal counts: the shares are exact."
        : own.tie
          ? `Two are equal: the ${own.next} goes next.`
          : `The ${own.next} is furthest behind.`;

const share = (initial: number) => ({
  initial,
  snap: true,
  control: { kind: "direct" as const, min: 1, max: LARGEST_SHARE },
});

/**
 * First each minute counts the same, and all jobs get the same. Then a minute counts less for a larger
 * share, and the same rule gives each job its share. A pause shows why a count must move up when a job
 * comes back.
 */
export const scene = defineScene<FairParams, FairModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    now: { initial: 0 },
    own: { initial: 0, snap: true },
    who: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    game: share(SHARES.game),
    video: share(SHARES.video),
    backup: share(SHARES.backup),
    minute: {
      initial: OWN_END,
      snap: true,
      control: { kind: "direct", min: 0, max: OWN_END },
    },
  },
  steps: [
    {
      id: "shares",
      title: "Not the same for all",
      controls: [],
      beats: [rest(2.8, three), go(0.8, "shares", shares), rest(3, shares)],
    },
    {
      id: "count",
      title: "Count the minutes",
      controls: [],
      beats: [
        go(0.2, "counts", count),
        rest(2.6, count),
        go(0.6, "smallest first", smallest, 0.4),
        runs(3.2, PLAIN_END, smallest),
        rest(0.8, smallest),
        go(0.6, "all the same", same),
        rest(2.8, same),
        go(1.8, "counts less", less),
        rest(3.4, less),
      ],
    },
    {
      id: "next",
      title: "Who goes next?",
      controls: ["who"],
      beats: [
        ...[
          go(0.2, "again", still),
          rest(0.3, still),
          runs(2.4, TOGETHER - 1, still),
          rest(0.6, still),
          go(0.6, "ask", ask),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, ask), ask: "who" as const },
        go(0.6, "next", reply),
        rest(3.4, reply),
        go(0.6, "last one", third, TOGETHER - 0.6),
        runs(1, TOGETHER, third),
        rest(1, third),
        go(0.6, "exact", six),
        rest(3, six),
        go(0.6, "close", close, TOGETHER + 0.4),
        runs(5, PAUSE.from, close),
        rest(1.2, close),
      ],
    },
    {
      id: "pause",
      title: "A pause",
      controls: [],
      beats: [
        go(0.2, "pause", pause),
        rest(0.4, pause),
        go(1.4, "farther", pause),
        rest(1.6, pause),
        go(0.6, "two share", two, PAUSE.from + 0.4),
        runs(4.2, PAUSE.to, two),
        rest(0.4, two),
        go(0.8, "far behind", back),
        rest(2.6, back),
        go(0.6, "alone", alone, PAUSE.to + 0.4),
        runs(4, STORY_END, alone),
        go(0.6, "others wait", wait),
        rest(3, wait),
      ],
    },
    {
      id: "up",
      title: "Move up after a pause",
      controls: [],
      beats: [
        go(0.1, "not yet", again),
        { duration: 0.05, to: { now: PAUSE.to }, caption: again, ease: linear },
        go(0.08, "once more", again),
        rest(2.4, again),
        go(1.6, "up", better),
        rest(3, better),
        go(0.6, "all run", all, PAUSE.to + 0.4),
        runs(4.6, STORY_END, all),
        rest(0.8, all),
        go(0.6, "price", price),
        rest(3, price),
        go(0.6, "often", price),
        rest(3, price),
      ],
    },
    {
      id: "try",
      title: "Your shares",
      controls: ["game", "video", "backup", "minute"],
      beats: [
        ...[
          go(0.1, "away", explore),
          { duration: 0.05, to: { own: 1 }, caption: explore, ease: linear },
          go(0.08, "own", explore),
        ].map((beat) => ({ ...beat, controls: [] })),
        rest(6, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
