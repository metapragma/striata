import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type NameModel, type NameParams } from "./math";
import { NOTES, shotOf } from "./math/film";
import { Overlay } from "./overlay";

type NameBeat = Beat<NameParams, NameModel>;
type Caption = NameBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): NameBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): NameBeat => ({ duration, caption });
const quiet = (beats: readonly NameBeat[]): NameBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const two = "Ada has a folder with two files.";
const looks = "It looks as if the files are in it.";
const only = "It has only names and numbers.";
const which = "The number says which file it is.";

const ben = "Ben wants the plan in his folder.";
const same = "He gets a name with the same 7.";
const noCopy = "Two names, and still one file.";
const changes = "Ben changes Lima to Kyiv.";
const sees = "So Ada sees Kyiv, too.";
const equal = "Neither name is the original.";

const cutsList = "Now Ada removes the name list.";
const listGone = "File 4 goes with it.";
const cutsPlan = "Then she removes the name plan.";
const asksPlan = "Is file 7 gone then, too?";
const replyPlan = ({ goes }: NameModel): string => {
  switch (goes) {
    case "yes":
      return "No, it stays. Ben has a line to it.";
    case "no":
      return "Right. Ben has a line to it.";
    case null:
      return "It stays. Ben has a line to it.";
  }
};
const enough = "One line is enough to hold it.";
const cuts = "To remove a name is to cut a line.";

const quick = "Ada makes a shortcut to /Ben/trip.";
const itsText = "It is a file, and its text is a name.";
const notHeld = "So it does not hold file 7.";

const opens = "A program opens file 7.";
const cutsTrip = "Then Ben removes his name, too.";
const asksHolds = "What still holds file 7?";
const replyHolds = ({ holds }: NameModel): string => {
  switch (holds) {
    case "nothing":
      return "One line is left: the program.";
    case "shortcut":
      return "Not the shortcut: the program.";
    case "program":
      return "Right. The program holds it.";
    case null:
      return "The program holds it.";
  }
};
const findsNothing = NOTES.nothing;
const full = "No name, but the file is there.";
const ends = "The program ends. Its line goes.";
const gone = "No line is left. Now file 7 goes.";

const explore = ({ cut: { quick, plan, trip, program }, lines }: NameModel): string => {
  if (lines === 0) {
    return "The last line is cut. File 7 goes.";
  }
  if (lines === 3) {
    return quick ? "Three lines still hold file 7." : "Click a name, or the program.";
  }
  if (lines === 2) {
    return "Two lines still hold file 7.";
  }
  return plan && trip
    ? "No name. The program holds it."
    : program && plan
      ? "Only Ben's name holds file 7."
      : "Only Ada's name holds file 7.";
};

const PRESS = { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } } as const;

/**
 * What a remove takes away. The picture has folders on the left and files on the right,
 * and a line between two equal numbers. A file goes when its last line goes.
 */
export const scene = defineScene<NameParams, NameModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    goes: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Is file 7 gone then, too?",
        min: 1,
        max: 2,
        options: ["Yes, it is gone", "No, it stays"],
      },
    },
    holds: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "What still holds file 7?",
        min: 1,
        max: 3,
        options: ["Nothing", "The shortcut", "The program"],
      },
    },
    noQuick: PRESS,
    noPlan: PRESS,
    noTrip: PRESS,
    ended: PRESS,
  },
  steps: [
    {
      id: "folder",
      title: "What a folder has",
      controls: [],
      beats: [
        rest(2.6, two),
        rest(2.6, looks),
        go(1.8, "apart", only),
        rest(1.6, only),
        go(0.5, "number", which),
        rest(3.4, which),
      ],
    },
    {
      id: "second",
      title: "A second name",
      controls: [],
      beats: [
        go(0.6, "seven", ben),
        rest(1.8, ben),
        go(0.8, "ben", same),
        go(1, "second line", same),
        rest(1, same),
        rest(2.2, noCopy),
        go(1, "change", changes),
        rest(1.2, changes),
        go(0.5, "sees", sees),
        rest(1.6, sees),
        go(0.5, "equal", equal),
        rest(2.8, equal),
      ],
    },
    {
      id: "remove",
      title: "Remove a name",
      controls: ["goes"],
      beats: [
        ...quiet([
          go(1, "cut list", cutsList),
          rest(1.2, cutsList),
          go(0.8, "list gone", listGone),
          rest(1.2, listGone),
          go(0.5, "ask plan", cutsPlan),
          rest(1.7, cutsPlan),
          rest(0.4, asksPlan),
        ]),
        { ...rest(12, asksPlan), ask: "goes" as const },
        go(1, "cut plan", replyPlan),
        rest(1.6, replyPlan),
        go(0.5, "one line", replyPlan),
        rest(0.6, replyPlan),
        ...quiet([rest(2.2, enough), go(0.5, "unlink", cuts), rest(3, cuts)]),
      ],
    },
    {
      id: "shortcut",
      title: "A shortcut",
      controls: [],
      beats: [
        go(1, "quick", quick),
        go(0.7, "quick line", quick),
        rest(0.9, quick),
        go(1.2, "path", itsText),
        rest(1.6, itsText),
        go(0.5, "symbolic", notHeld),
        rest(2.8, notHeld),
      ],
    },
    {
      id: "no-name",
      title: "No name is left",
      controls: ["holds"],
      beats: [
        ...quiet([
          go(1.2, "open", opens),
          rest(2.4, opens),
          go(1, "cut trip", cutsTrip),
          rest(1.4, cutsTrip),
          rest(0.4, asksHolds),
        ]),
        { ...rest(12, asksHolds), ask: "holds" as const },
        go(0.5, "holds", replyHolds),
        rest(2.6, replyHolds),
        ...quiet([
          go(0.5, "finds nothing", findsNothing),
          rest(1.8, findsNothing),
          go(0.5, "full", full),
          rest(2.8, full),
          go(1, "cut program", ends),
          rest(1.4, ends),
          go(0.8, "file gone", gone),
          rest(1.2, gone),
          go(0.5, "old words", gone),
          rest(3, gone),
        ]),
      ],
    },
    {
      id: "try",
      title: "Cut the lines yourself",
      controls: ["noQuick", "noPlan", "noTrip", "ended"],
      beats: [...quiet([go(0.25, "try", explore)]), rest(5.4, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
