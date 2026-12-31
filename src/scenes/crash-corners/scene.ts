import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type CrashModel, type CrashParams, model } from "./math";
import { shotOf } from "./math/film";
import { resultOf } from "./math/story";
import { Overlay } from "./overlay";

type CrashBeat = Beat<CrashParams, CrashModel>;
type Caption = CrashBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): CrashBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): CrashBeat => ({ duration, caption });
const quiet = (beats: readonly CrashBeat[]): CrashBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const plan = "File 7 is Ada's plan, in block 3.";
const free = "The map says: block 5 is free.";
const adds = "Ada adds a line: Kyiv to Lviv.";
const list = "The file must say: 3 and 5.";
const map = "The map must say: 5 is taken.";
const three = "So the disk needs three writes.";

const first = "The file goes first.";
const points = "Now the plan goes on in block 5.";
const crash = "Then the power fails.";
const asksReads = "What does Ada read in her plan?";
const replyReads = ({ reads }: CrashModel): string => {
  switch (reads) {
    case "one line":
      return "No, two. One is from another file.";
    case "both lines":
      return "Two, but one is from another file.";
    case "wrong line":
      return "Right. One is from another file.";
    case null:
      return "Oslo to Kyiv, and then visa, keys.";
  }
};
const mapSays = "And the map says: 5 is free.";

const one = "This is one disk after a crash.";
const eight = "A crash leaves one of eight disks.";
const lines = "Each line is one write.";
const fine = "Only the block: still the old plan.";
const lost = "In these two, no file has block 5.";
const looksFree = "Here, block 5 looks free.";
const wrong = "Here, Ada reads the wrong words.";
const asksWay = "Which order has no wrong disk?";
const replyWay = ({ way }: CrashModel): string => {
  switch (way) {
    case "file":
    case "map":
      return "No. After one write, it is wrong.";
    case "block":
      return "No. After two writes, it is wrong.";
    case "none":
      return "Right. There is none.";
    case null:
      return "There is none.";
  }
};
const lastStop = "After two writes, always wrong.";

const mild = "A lost block is the smallest fault.";
const fileLast = "So the file goes last.";
const rule = "The file must not say 5 too early.";

const explore = ({ stop }: CrashModel): string => {
  if (stop === null) {
    return "Click a disk. The power fails there.";
  }
  switch (resultOf(stop)) {
    case "old plan":
      return "The old plan. Her line is lost.";
    case "lost":
      return "Block 5 is lost. No file has it.";
    case "wrong words":
      return "Ada reads words of another file.";
    case "looks free":
      return "The new plan, but 5 looks free.";
    case "new plan":
      return "All three are done. The new plan.";
  }
};

/**
 * Why no order of three writes is safe. A crash can leave eight disks, and each order is a
 * way through four of them. The last disk before the end is always wrong.
 */
export const scene = defineScene<CrashParams, CrashModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    reads: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "What does Ada read in her plan?",
        min: 1,
        max: 3,
        options: ["Only her old line", "Both of her lines", "A line of another file"],
      },
    },
    way: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which order has no wrong disk?",
        min: 1,
        max: 4,
        options: ["File first", "Block first", "Map first", "There is none"],
      },
    },
    stop: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 8 } },
  },
  steps: [
    {
      id: "three",
      title: "Three writes",
      controls: [],
      beats: [
        rest(3, plan),
        go(0.8, "free block", free),
        rest(2.4, free),
        go(0.8, "new line", adds),
        rest(2.6, adds),
        go(0.8, "new list", list),
        rest(1.6, list),
        go(0.8, "new map", map),
        rest(1.6, map),
        go(0.5, "three", three),
        rest(2.9, three),
      ],
    },
    {
      id: "crash",
      title: "One crash",
      controls: ["reads"],
      beats: [
        ...quiet([
          go(1.2, "file down", first),
          rest(0.6, first),
          go(0.8, "points", points),
          rest(1.6, points),
          go(0.8, "crash", crash),
          rest(1.2, crash),
          rest(0.4, asksReads),
        ]),
        { ...rest(12, asksReads), ask: "reads" as const },
        go(0.5, "reads", replyReads),
        rest(2.7, replyReads),
        ...quiet([go(0.5, "map says", mapSays), rest(2.4, mapSays)]),
      ],
    },
    {
      id: "stops",
      title: "Every stop",
      controls: ["way"],
      beats: [
        ...quiet([
          go(1.6, "one disk", one),
          rest(0.8, one),
          go(1, "eight", eight),
          rest(2.5, eight),
          go(1.2, "lines", lines),
          rest(2.5, lines),
          go(0.5, "fine", fine),
          rest(2.6, fine),
          go(0.5, "lost", lost),
          rest(2.6, lost),
          go(0.5, "looks free", looksFree),
          rest(2.4, looksFree),
          go(0.5, "wrong words", wrong),
          rest(1.8, wrong),
          go(0.5, "which", asksWay),
        ]),
        { ...rest(12, asksWay), ask: "way" as const },
        rest(2, replyWay),
        ...quiet([go(0.5, "last stop", lastStop), rest(2.7, lastStop)]),
      ],
    },
    {
      id: "best",
      title: "The best order",
      controls: [],
      beats: [
        go(0.8, "best", mild),
        rest(2.4, mild),
        go(0.5, "file last", fileLast),
        rest(2.4, fileLast),
        go(0.5, "log", rule),
        rest(2.8, rule),
      ],
    },
    {
      id: "try",
      title: "Stop it yourself",
      controls: ["stop"],
      beats: [...quiet([go(0.25, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
