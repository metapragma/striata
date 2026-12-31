import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type StopModel, type StopParams } from "./math";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { END, RUN_IDS, type RunId } from "./math/run";
import { Overlay } from "./overlay";

type StopBeat = Beat<StopParams, StopModel>;

/** The picture goes to a shot, and the time on the CPU goes on. The model gives the shot its soft start. */
const go = (
  duration: number,
  shot: string,
  caption: StopBeat["caption"],
  now?: number,
): StopBeat => ({
  duration,
  to: { shot: shotOf(shot), ...(now === undefined ? {} : { now }) },
  caption,
  ease: linear,
});
/** Only the time on the CPU goes on. */
const runs = (duration: number, now: number, caption: StopBeat["caption"]): StopBeat => ({
  duration,
  to: { now },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: StopBeat["caption"]): StopBeat => ({ duration, caption });
/** The pieces are away, and another run starts at this time. */
const starts = (run: RunId, now: number, caption: StopBeat["caption"]): StopBeat => ({
  duration: 0.05,
  to: { run: RUN_IDS.indexOf(run), now },
  caption,
  ease: linear,
});

const share = "Music and a game share one CPU.";
const picks = "The kernel decides who runs.";
const code = "It is code. It needs the CPU, too.";
const away = "While the music runs, it does not.";

const call = "The music calls the kernel.";
const next = "Now the kernel picks the game.";
const key = "You press a key: a device rings.";

const bug = "Again, but the game has a bug.";
const loop = "It runs in a loop without an end.";
const ask = "Who can take the CPU back?";
const reply = ({ who }: StopModel): string =>
  who === 0
    ? "Nobody, if no device rings."
    : who === 3
      ? "Right, if no device rings."
      : `No: the ${who === 1 ? "kernel" : "music"} does not run.`;
const empty = "The row of the kernel stays empty.";
const restart = "Then only a restart helps.";

const timer = "Now the kernel sets a timer first.";
const again = "Then it lets the program run.";
const rings = ({ timer: after }: StopModel): string => `After ${after} ms, the timer rings.`;
const back = "The kernel is back. It picks again.";
const bothRun = "The game loops, and both still run.";
const tries = "The game tries to stop the timer.";
const may = "But only the kernel may do that.";
const ends = "So the kernel ends the game.";

const explore = ({ own: { touched, off, loops, keeps, away: long } }: StopModel): string => {
  if (!touched) {
    return "Both call. Now change a rule.";
  }
  if (keeps !== null) {
    return `No ring: the ${keeps} keeps the CPU.`;
  }
  return off
    ? "It works, because both call."
    : loops === 2
      ? "Both loop, and both still run."
      : `After ${long}, the kernel is back.`;
};

/**
 * The kernel is not a guard that watches the programs. It is code that needs the same
 * CPU. So the kernel must start a timer before it lets a program run.
 */
export const scene = defineScene<StopParams, StopModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    run: { initial: 0, snap: true },
    now: { initial: 0 },
    who: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    off: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
    music: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
    game: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
  },
  steps: [
    {
      id: "one",
      title: "One CPU",
      controls: [],
      beats: [
        rest(2.4, share),
        go(0.8, "kernel", picks),
        rest(2.4, picks),
        go(1.4, "code", code, 2),
        rest(2, code),
        go(1.8, "away", away, 5.4),
        rest(2.4, away),
      ],
    },
    {
      id: "back",
      title: "How the kernel comes back",
      controls: [],
      beats: [
        go(0.6, "call", call, 6.4),
        runs(1.4, 9, call),
        rest(3.8, call),
        go(0.6, "picks", next, 9.4),
        runs(1.6, 12.4, next),
        rest(0.8, next),
        go(0.6, "key", key, 13),
        runs(1.4, 15, key),
        rest(3, key),
      ],
    },
    {
      id: "loop",
      title: "A program without an end",
      controls: ["who"],
      beats: [
        ...[
          go(0.2, "again", bug),
          starts("stuck", 0, bug),
          go(0.6, "bug", bug, 2),
          runs(1.6, 9, bug),
          go(0.6, "loop", loop, 10.4),
          runs(3, 18, loop),
          rest(0.6, loop),
          go(0.6, "who", ask),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, ask), ask: "who" as const },
        go(0.6, "nobody", reply, 20.4),
        runs(4, END, reply),
        go(0.6, "empty", empty),
        rest(2.4, empty),
        go(0.6, "restart", restart),
        rest(3, restart),
      ],
    },
    {
      id: "timer",
      title: "The timer",
      controls: [],
      beats: [
        go(0.2, "once more", timer),
        starts("timer", 0, timer),
        go(0.8, "timer", timer, 2),
        rest(2.4, timer),
        go(0.6, "runs", again, 3.5),
        runs(4, 18.4, again),
        go(0.6, "rings", rings, 21),
        rest(3.4, rings),
        go(0.6, "back", back, 22),
        runs(1.4, 28, back),
        rest(1, back),
        go(0.6, "both run", bothRun, 30.4),
        runs(3.4, END, bothRun),
        rest(1.6, bothRun),
        go(0.4, "third time", tries),
        starts("breaks in", 0, tries),
        go(0.6, "breaks in", tries, 2.4),
        runs(2.2, 13.4, tries),
        go(0.6, "tries", may, 16),
        rest(2.8, may),
        go(0.6, "ends", ends, 18),
        runs(2.4, END, ends),
        rest(1, ends),
      ],
    },
    {
      id: "try",
      title: "Change the rules",
      controls: ["off", "music", "game"],
      beats: [
        ...[
          go(0.1, "last time", explore),
          starts("both", END, explore),
          go(0.1, "try", explore),
        ].map((beat) => ({ ...beat, controls: [] })),
        rest(6, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
