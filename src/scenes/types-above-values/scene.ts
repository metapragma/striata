import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { FILE, type ModulesModel, type ModulesParams, model, shotOf } from "./math";
import { Overlay } from "./overlay";

type ModulesBeat = Beat<ModulesParams, ModulesModel>;
type Caption = ModulesBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): ModulesBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): ModulesBeat => ({ duration, caption });
const quiet = (beats: readonly ModulesBeat[]): ModulesBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const module = "A module has a type and a value.";
const makes = "A function makes a new module.";
const list = "From the type int, it makes int[].";
const values = "From the value 7, it makes [7].";

const nine = "Now the value is 9.";
const lower = "Only the lower half changes.";
const text = "Now the module is text and “hi”.";
const both = "Now both halves change.";
const rule = "Here no line goes up to a type.";

const file = "The value can come from a file.";
const late = "Then we know it only in the run.";
const known = "But we know the type now: text[].";
const cut = "So we can cut the function here.";
const compiler = "The compiler uses the upper half.";
const program = "The program runs the lower half.";

const picks = "Now the file picks the module.";
const ask = "What is the type before the run?";
const reply = ({ guess }: ModulesModel): string => {
  switch (guess) {
    case "open":
      return "Right: only the run decides it.";
    case "text":
    case "int":
      return "No: only the run decides it.";
    case null:
      return "Only the run decides it.";
  }
};
const first = "One run gives int[].";
const next = "The next run gives text[].";
const up = "So a line goes up: value to type.";
const none = "The compiler cannot pick one.";
const refused = "Some languages refuse this line.";
const dependent = "Other languages allow it.";

const table = "A table has two halves, too.";
const pivot = "A pivot makes columns from rows.";
const names = "So you write the column names.";

const now = "Now change the picture.";
const explore = ({ picks: by, type }: ModulesModel): string =>
  type === null
    ? "int[] or text[]: the run decides."
    : by === "file"
      ? `The type is ${type}, for each file.`
      : `The type is ${type}, for each value.`;

/**
 * A module is a card: its type stands above, and its value below. A function has two halves, and no line goes from
 * the value half up to the type half. So the type half works alone, before the program runs.
 */
export const scene = defineScene<ModulesParams, ModulesModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "What is the type of the result, before the run?",
        min: 1,
        max: 3,
        options: ["text[]", "int[]", "One of the two, not known yet"],
      },
    },
    module: { initial: FILE, snap: true, control: { kind: "direct", min: 0, max: FILE } },
    int: { initial: 1, snap: true, control: { kind: "direct", min: 0, max: 1 } },
    text: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
    fn: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
  },
  steps: [
    {
      id: "function",
      title: "A function for modules",
      controls: [],
      beats: [
        rest(4, module),
        go(1.2, "box", makes),
        rest(1.8, makes),
        go(2.4, "type", list),
        rest(1.2, list),
        go(2.4, "value", values),
        rest(1.4, values),
      ],
    },
    {
      id: "change",
      title: "What changes?",
      controls: [],
      beats: [
        go(2.6, "9", nine),
        rest(2.8, lower),
        go(2.8, "text", text),
        rest(2.8, both),
        go(0.8, "rule", rule),
        rest(3.4, rule),
      ],
    },
    {
      id: "before",
      title: "Before the run",
      controls: [],
      beats: [
        go(1.4, "file", file),
        rest(1.6, file),
        rest(2.6, late),
        go(0.8, "known", known),
        rest(2.4, known),
        go(1.4, "cut", cut),
        rest(1.6, cut),
        go(0.8, "compiler", compiler),
        rest(3, compiler),
        go(2.4, "program", program),
        rest(2.6, program),
      ],
    },
    {
      id: "file",
      title: "The file picks the module",
      controls: ["guess"],
      beats: [
        ...quiet([go(1.8, "module from file", picks), rest(2, picks), go(0.4, "open", ask)]),
        { ...rest(12, ask), ask: "guess" as const },
        go(0.6, "not known", reply),
        rest(2.4, reply),
        ...quiet([
          go(2.6, "int run", first),
          rest(0.8, first),
          go(2.6, "text run", next),
          rest(0.8, next),
          go(1.6, "up", up),
          rest(2.2, up),
          go(0.8, "no answer", none),
          rest(2.2, none),
          go(0.6, "refused", refused),
          rest(3.4, refused),
          go(0.6, "dependent", dependent),
          rest(3.6, dependent),
        ]),
      ],
    },
    {
      id: "table",
      title: "The same rule for tables",
      controls: [],
      beats: [
        go(1.4, "table", table),
        rest(3, table),
        go(2.6, "pivot", pivot),
        rest(2, pivot),
        go(1.2, "names", names),
        rest(4, names),
      ],
    },
    {
      id: "try",
      title: "Change the picture",
      controls: ["module", "int", "text", "fn"],
      beats: [...quiet([go(1.4, "back", now), go(0.8, "try", now)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
