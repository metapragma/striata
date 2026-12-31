import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type PathModel, type PathParams } from "./math";
import { CHANGES, FILES } from "./math/disk";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { Overlay } from "./overlay";

type PathBeat = Beat<PathParams, PathModel>;
type Caption = PathBeat["caption"];

/** The picture goes to a shot. The model gives the shot its soft start. */
const go = (duration: number, shot: string, caption: Caption): PathBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): PathBeat => ({ duration, caption });
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly PathBeat[]): readonly PathBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const block = "Here, each file is one block.";
const points = "A folder points to its files.";
const root = "The root points to the two folders.";
const start = "The start points to the root.";

const change = "Sea changes. Its old block stays.";
const ask = "Block 8 is new. How many in all?";
const reply = ({ value }: PathModel): string => {
  switch (ANSWERS[value - 1]) {
    case "3 blocks":
      return "Right, three. Nothing points to 8.";
    case "1 block":
      return "No, three. Nothing points to 8.";
    case "7 blocks":
      return "No, three: the others can stay.";
    default:
      return "Three. Nothing points to 8 yet.";
  }
};
const folder = "So photos needs a new block: 9.";
const instead = "It points to 8, not to 2.";
const same = "The same for the root: block 10.";
const levels = "One new block on each level.";

const still = "The start still points to 7.";
const now = "One more write: it points to 10.";
const shared = "Four blocks are in both trees.";
const old = "And root 7 still has the old sea.";
const alone = "Without root 7, these are free.";

const explore = ({ isFirst, older, written }: PathModel): string => {
  if (isFirst) {
    return "Click a file to change it.";
  }
  if (older !== null) {
    return `Root ${older.root} still has the old ${older.file}.`;
  }
  const [file, folder, root] = written;
  return `Three new blocks: ${file}, ${folder} and ${root}.`;
};

/**
 * A tree of blocks. A change copies one block on each level, and the line of each copy goes to the new block
 * below it. Then the line of the start moves to the new root. A click on a root makes its tree bright.
 */
export const scene = defineScene<PathParams, PathModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    value: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    second: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: FILES.length } },
    third: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: FILES.length } },
    look: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: CHANGES + 1 } },
  },
  steps: [
    {
      id: "disk",
      title: "The blocks of a disk",
      controls: [],
      beats: [
        rest(3.6, block),
        go(1.4, "folders", points),
        rest(3.6, points),
        go(1.2, "root", root),
        rest(1.6, root),
        go(1.2, "start", start),
        rest(3.8, start),
      ],
    },
    {
      id: "change",
      title: "One file changes",
      controls: ["value"],
      beats: [
        ...quiet([go(1.4, "change", change), rest(4.2, change), go(0.6, "ask", ask)]),
        { ...rest(12, ask), ask: "value" as const },
        go(0.6, "nobody", reply),
        rest(2.2, reply),
        go(1.6, "new folder", folder),
        rest(1, folder),
        go(0.6, "old folder", instead),
        rest(3.4, instead),
        go(1.6, "new root", same),
        rest(1.6, same),
        go(0.8, "levels", levels),
        rest(4.6, levels),
      ],
    },
    {
      id: "switch",
      title: "From the old tree to the new one",
      controls: [],
      beats: [
        go(1, "still", still),
        rest(3.6, still),
        go(1.4, "switch", now),
        rest(4.6, now),
        go(0.8, "shared", shared),
        rest(2.8, shared),
        go(0.8, "old", old),
        rest(4.4, old),
        go(0.8, "alone", alone),
        rest(3.6, alone),
      ],
    },
    {
      id: "try",
      title: "Your turn",
      controls: ["second", "third", "look"],
      beats: [...quiet([go(0.8, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
