import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type PlugModel, type PlugParams } from "./math";
import { ANSWERS } from "./math/draw";
import { FIRST, shotOf } from "./math/film";
import type { Box } from "./math/plugs";
import { Overlay } from "./overlay";

type PlugBeat = Beat<PlugParams, PlugModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: PlugBeat["caption"]): PlugBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: PlugBeat["caption"]): PlugBeat => ({ duration, caption });
/** A value that only a click in the picture sets. */
const clicked = (box: Box) =>
  ({
    initial: Number(FIRST[box]),
    snap: true,
    control: { kind: "direct", min: 0, max: 1 },
  }) as const;
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly PlugBeat[]): readonly PlugBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const starts = "A shell starts programs for you.";
const plug = "Its words go out at plug 1.";
const toScreen = "Its line goes to the screen.";
const type = "You type: hello.";
const copies = "First the shell makes a copy.";
const same = "The copy gets its own line, too.";
const becomes = "Then the copy becomes hello.";
const stays = "But the line stays as it was.";
const writes = "hello writes a word to plug 1.";
const onScreen = "So the word is on the screen.";
const ends = "When hello ends, the shell goes on.";

const typeFile = "You type: hello > note.txt.";
const toFile = "With >, the word must go to a file.";
const again = "Again the shell makes a copy.";
const asksMover = "Who moves its line to the file?";
const replyMover = ({ mover }: PlugModel): string => {
  switch (mover) {
    case "The copy":
      return "Right, while it is still a shell.";
    case "The shell":
      return "No: it needs its own line later.";
    case "hello":
      return "No: hello knows no file name.";
    case null:
      return "The copy does, while it is a shell.";
  }
};
const staysThere = "And the line stays at the file.";
const inFile = "So the word is in the file.";
const asBefore = "hello did the same as before.";
const knows = "It does not know about the file.";

const early = "What if the shell moves its line?";
const copyGets = "Then the copy starts with this line.";
const helloFile = "Hello goes to the file, as it must.";
const bye = "Next, you type only: bye.";
const newCopy = "The new copy has this line, too.";
const byeFile = "Bye goes to the file, too.";
const wrong = "But you wanted it on the screen.";
const back = "Again from the start.";
const keeps = "Now the shell keeps its line.";
const only = "Only the copy moves its line.";
const onlyHello = "So Hello goes to the file.";

const two = "Then bye writes to the screen.";
const explore = ({ tried }: PlugModel): string => {
  if (tried === null) {
    return "Who moves its line? Click its plug.";
  }
  const { hello, bye: other } = tried;
  if (hello === other) {
    return hello === "file" ? "Both words are in the file." : "Both words are on the screen.";
  }
  return hello === "file" ? "Only Hello is in the file." : "Only Bye is in the file.";
};

/**
 * Who sends the output of a program to a file. Two boxes: the shell and its copy. The color of a box
 * is its program, and a line shows where its plug 1 leads. The copy moves its line, then it becomes
 * the other program, and the line stays.
 */
export const scene = defineScene<PlugParams, PlugModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    mover: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: asksMover,
        min: 1,
        max: ANSWERS.length,
        options: [...ANSWERS],
      },
    },
    shell: clicked("shell"),
    hello: clicked("hello"),
    bye: clicked("bye"),
  },
  steps: [
    {
      id: "command",
      title: "One command",
      controls: [],
      beats: [
        rest(2.2, starts),
        go(0.6, "plug", plug),
        rest(1.8, plug),
        rest(2.4, toScreen),
        go(0.6, "type", type),
        rest(1.2, type),
        go(1.3, "copy", copies),
        rest(1.2, copies),
        go(0.5, "same line", same),
        rest(2, same),
        go(1.2, "change", becomes),
        rest(1.2, becomes),
        go(0.5, "line stays", stays),
        rest(1.9, stays),
        go(1.6, "write", writes),
        rest(2.2, onScreen),
        go(0.7, "end", ends),
        rest(1.6, ends),
      ],
    },
    {
      id: "file",
      title: "The same program",
      controls: ["mover"],
      beats: [
        ...quiet([
          go(0.7, "file", typeFile),
          rest(1.6, typeFile),
          rest(2.7, toFile),
          go(1.3, "file copy", again),
          rest(1.2, again),
          go(0.5, "ask", asksMover),
        ]),
        { ...rest(12, asksMover), ask: "mover" as const },
        go(1.2, "move", replyMover),
        rest(2, replyMover),
        go(1.2, "file change", becomes),
        rest(0.6, becomes),
        go(0.5, "file line stays", staysThere),
        rest(1.6, staysThere),
        go(1.6, "file write", writes),
        rest(2.4, inFile),
        rest(2, asBefore),
        rest(2.4, knows),
      ],
    },
    {
      id: "early",
      title: "Another moment",
      controls: [],
      beats: [
        go(0.7, "early", early),
        rest(0.9, early),
        go(1, "early move", early),
        rest(0.6, early),
        go(1.3, "early copy", copyGets),
        rest(1.6, copyGets),
        go(1.8, "early write", helloFile),
        rest(1, helloFile),
        go(0.6, "bye", bye),
        rest(1.2, bye),
        go(1.3, "bye copy", newCopy),
        rest(1.4, newCopy),
        go(1.8, "bye write", byeFile),
        rest(1, byeFile),
        rest(2.2, wrong),
        go(0.9, "back", back),
        rest(0.8, back),
        rest(2.1, keeps),
        go(1.3, "only the copy", only),
        rest(1.2, only),
        go(1.8, "right", onlyHello),
        rest(1, onlyHello),
      ],
    },
    {
      id: "try",
      title: "You move a line",
      controls: ["shell", "hello", "bye"],
      beats: [
        ...quiet([go(1, "two", two), rest(1.7, two), go(0.5, "try", explore)]),
        rest(4.5, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
