import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type FirstModel, type FirstParams, model } from "./math";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { END, ORDERS, RUN_IDS, type RunId } from "./math/run";
import { Overlay } from "./overlay";

type FirstBeat = Beat<FirstParams, FirstModel>;

/** The picture goes to a shot, and the time goes on. The model gives the shot its soft start. */
const go = (
  duration: number,
  shot: string,
  caption: FirstBeat["caption"],
  now?: number,
): FirstBeat => ({
  duration,
  to: { shot: shotOf(shot), ...(now === undefined ? {} : { now }) },
  caption,
  ease: linear,
});
/** Only the time goes on. */
const runs = (duration: number, now: number, caption: FirstBeat["caption"]): FirstBeat => ({
  duration,
  to: { now },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: FirstBeat["caption"]): FirstBeat => ({
  duration,
  caption,
});
/** The rows are away, and another run starts. */
const starts = (run: RunId, now: number, caption: FirstBeat["caption"]): FirstBeat => ({
  duration: 0.05,
  to: { run: RUN_IDS.indexOf(run), now },
  caption,
  ease: linear,
});

const three = "Three jobs wait for one CPU.";
const first = "First the video. The others wait.";
const then = "Then the photo, and then the mail.";
const average = "The average is 10 minutes.";

const mail = "The mail needs 1, but it waits 11.";
const video = "Both others wait for the video.";

const swap = "Now swap two neighbours.";
const one = "Mail wins 4. Photo loses 1.";
const two = "Mail wins 7. Video loses 1.";
const last = "Photo wins 7. Video loses 4.";
const sorted = "Short first: no swap helps now.";

const alone = "Now the video is alone at first.";
const comes = "After 4 minutes, a mail comes.";
const left = "The video has 3 left, the mail 1.";
const goes = "So the mail interrupts the video.";
const waits = "The video waits only 1 minute.";
const less = "The average is 4.5, not 5.5.";
const again = "Again, but now a photo comes.";
const ask = "Who gets the CPU now?";
const reply = ({ who }: FirstModel): string =>
  who === 0
    ? "The video: it has only 3 left."
    : who === 1
      ? "Right, it has only 3 left."
      : "No: the video has only 3 left.";
const counts = "Compare the time that is left.";
const small = "The average is 7, not 7.5.";
const ever = "But a long job can wait for ever.";

const unknown = "Often, nobody knows the lengths.";
const turns = "All can take turns of 1 minute.";
const soon = "The mail starts after 2, not 11.";
const better = "The average is 8, not 10.";
const price = "But turns do not always help.";

const explore = ({ own }: FirstModel): string =>
  !own.touched
    ? "Click a job: it goes one place up."
    : own.turns
      ? `With turns, it is ${own.average}.`
      : own.swapHelps
        ? `Average ${own.average}. A swap can still help.`
        : `Average ${own.average}. No swap can help now.`;

/**
 * The work is the same in each order. Only the waiting changes: the first job is in the
 * waiting of all others. After a swap of two neighbours, one of the two waits for the other
 * one, and before it was the other way round. No other job sees the swap. This is the proof.
 */
export const scene = defineScene<FirstParams, FirstModel>({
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
    order: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: ORDERS.length - 1 },
    },
    turns: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
  },
  steps: [
    {
      id: "queue",
      title: "One after the other",
      controls: [],
      beats: [
        rest(3.4, three),
        go(0.6, "runs", first, 1),
        runs(3.2, 7, first),
        runs(2.8, END, then),
        rest(1, then),
        go(0.8, "average", average),
        rest(2.4, average),
      ],
    },
    {
      id: "waiting",
      title: "Where the time goes",
      controls: [],
      beats: [
        go(0.8, "mail waits", mail),
        rest(2.6, mail),
        go(0.8, "video blocks", video),
        rest(2.6, video),
      ],
    },
    {
      id: "swaps",
      title: "Swap two neighbours",
      controls: [],
      beats: [
        go(0.8, "before", swap),
        rest(2.4, swap),
        go(2, "first swap", one),
        rest(2.8, one),
        go(2, "second swap", two),
        rest(2.4, two),
        go(2, "third swap", last),
        rest(2.4, last),
        go(0.8, "sorted", sorted),
        rest(3.6, sorted),
      ],
    },
    {
      id: "late",
      title: "A job comes late",
      controls: ["who"],
      beats: [
        ...[
          go(0.2, "away", alone),
          starts("mail", 0, alone),
          go(0.8, "late", alone),
          runs(1.6, 3.4, alone),
          go(0.6, "mail comes", comes, 4),
          rest(1.4, comes),
          rest(2.8, left),
          go(1, "mail first", goes, 5),
          rest(2, goes),
          go(1.6, "mail done", waits, 8),
          rest(0.8, waits),
          go(0.8, "mail average", less),
          rest(2.2, less),
          go(0.6, "away again", again),
          starts("photo", 0, again),
          go(0.8, "photo late", again),
          runs(1.4, 4, again),
          go(0.6, "ask", ask),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, ask), ask: "who" as const },
        go(0.6, "video goes on", reply),
        rest(2, reply),
        go(0.6, "photo waits", counts, 5),
        runs(2.4, 11, counts),
        rest(0.8, counts),
        go(0.8, "photo average", small),
        rest(2.2, small),
        go(0.6, "for ever", ever),
        rest(3, ever),
      ],
    },
    {
      id: "turns",
      title: "Take turns",
      controls: [],
      beats: [
        go(0.2, "away for turns", unknown),
        starts("turns", 0, unknown),
        go(0.8, "turns", unknown),
        rest(1.6, unknown),
        runs(2.8, 6, turns),
        go(0.6, "soon", soon, 7.5),
        runs(1.8, END, soon),
        rest(1, soon),
        go(0.8, "all done", better),
        rest(2.6, better),
        go(0.6, "price", price),
        rest(4, price),
      ],
    },
    {
      id: "try",
      title: "Your order",
      controls: ["order", "turns"],
      beats: [
        ...[
          go(0.1, "away at last", explore),
          starts("swaps", END, explore),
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
