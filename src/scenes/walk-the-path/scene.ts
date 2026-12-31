import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type PathModel, type PathParams } from "./math";
import { ANSWERS } from "./math/draw";
import { MEMORIES, PATHS, shotOf } from "./math/film";
import { Overlay } from "./overlay";

type PathBeat = Beat<PathParams, PathModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: PathBeat["caption"]): PathBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: PathBeat["caption"]): PathBeat => ({ duration, caption });
/** A value that only a click in the picture sets. */
const picked = (max: number) =>
  ({ initial: 0, snap: true, control: { kind: "direct", min: 0, max } }) as const;
const question = (label: string, options: readonly string[]) =>
  ({
    initial: 0,
    snap: true,
    control: { kind: "answer", label, min: 1, max: options.length, options: [...options] },
  }) as const;
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly PathBeat[]): readonly PathBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const wants = "A program wants to read /Ada/list.";
const has = "The disk has files and blocks.";
const numbers = "The disk finds things by number.";
const byName = "The path has only names.";

const start = "The start is known: / is file 2.";
const toRoot = "File 2 says: go to block 8.";
const list = "These names are in the folder /.";
const ada = "The folder Ada has the number 6.";
const asksNext = "What must the disk read next?";
const replyNext = ({ said }: PathModel): string => {
  switch (said.next) {
    case "File 6":
      return "Right. A folder is a file, too.";
    case "Block 6":
      return "No: this 6 is a file number.";
    case "File 7":
      return "No: nothing says 7 yet.";
    case null:
      return "File 6. A folder is a file, too.";
  }
};

const toAda = "File 6 says: go to block 9.";
const isFour = "The name list has the number 4.";
const four = "So the disk reads file 4.";
const words = "And block 5 has the words.";

const six = "Six reads for one small file.";
const two = "Each name costs two reads.";
const pair = "First its file, then its block.";
const noOther = "Each read needs the one before it.";

const keeps = "The memory keeps the six copies.";
const plan = "The next path is /Ada/plan.";
const asksCount = "How many reads does this need?";
const replyCount = ({ said }: PathModel): string => {
  switch (said.count) {
    case "Two":
      return "Right: only file 7 and block 3.";
    case "None":
      return "No: file 7 was not in the memory.";
    case "Six":
      return "No: four of the six were there.";
    case null:
      return "Two: only file 7 and block 3.";
  }
};
const same = "The same start needs no new read.";

const explore = ({ tried }: PathModel): string => {
  if (tried === null) {
    return "Click a name in a block.";
  }
  const { reads, fromEmpty } = tried;
  if (fromEmpty) {
    return reads === 6 ? "Six: two for each name." : "Four: two for each name.";
  }
  return reads === 0
    ? "None. The memory has it all."
    : reads === 2
      ? "Two. The memory has the rest."
      : "Four. The memory has the start.";
};

/**
 * What the disk must read before a program gets the words of a file. The path is pulled apart, and
 * below each name stand the two things that the disk had to read for it: a file and its block. A
 * line joins two equal numbers. The next path with the same start needs only the end.
 */
export const scene = defineScene<PathParams, PathModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    next: question(asksNext, ANSWERS.next),
    count: question(asksCount, ANSWERS.count),
    path: picked(PATHS.length),
    memory: picked(MEMORIES.length),
  },
  steps: [
    {
      id: "names",
      title: "Names and numbers",
      controls: [],
      beats: [
        rest(2.2, wants),
        go(0.7, "disk", has),
        rest(3.6, has),
        go(0.5, "numbers", numbers),
        rest(1.6, numbers),
        go(1.2, "apart", byName),
        rest(1.4, byName),
      ],
    },
    {
      id: "first",
      title: "The first folder",
      controls: ["next"],
      beats: [
        ...quiet([
          go(1.4, "file 2", start),
          rest(2.6, start),
          go(1.4, "block 8", toRoot),
          rest(0.8, toRoot),
          rest(2.2, list),
          go(0.5, "Ada is 6", ada),
          rest(1.6, ada),
          go(0.5, "ask next", asksNext),
        ]),
        { ...rest(12, asksNext), ask: "next" as const },
        go(1.4, "file 6", replyNext),
        rest(0.8, replyNext),
        go(0.5, "other number", replyNext),
        rest(1.8, replyNext),
      ],
    },
    {
      id: "next",
      title: "The next names",
      controls: [],
      beats: [
        go(1.4, "block 9", toAda),
        rest(1, toAda),
        go(0.5, "list is 4", isFour),
        rest(1.7, isFour),
        go(1.4, "file 4", four),
        rest(0.7, four),
        go(1.4, "block 5", words),
        rest(1.2, words),
      ],
    },
    {
      id: "count",
      title: "Count the reads",
      controls: [],
      beats: [
        go(0.7, "six", six),
        rest(3, six),
        go(0.4, "two for each", two),
        rest(2.4, two),
        go(0.4, "file, then block", pair),
        rest(2.6, pair),
        go(0.4, "no shorter way", noOther),
        rest(2.4, noOther),
      ],
    },
    {
      id: "memory",
      title: "The next path",
      controls: ["count"],
      beats: [
        ...quiet([
          go(0.7, "memory", keeps),
          rest(1.6, keeps),
          go(0.8, "plan", plan),
          rest(1.6, plan),
          go(0.5, "ask count", asksCount),
        ]),
        { ...rest(12, asksCount), ask: "count" as const },
        go(1.4, "file 7", replyCount),
        go(1.4, "block 3", replyCount),
        rest(1.2, replyCount),
        go(0.6, "same start", same),
        rest(3.4, same),
      ],
    },
    {
      id: "try",
      title: "You choose the path",
      controls: ["path", "memory"],
      beats: [...quiet([go(0.6, "try", explore)]), rest(5.4, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
