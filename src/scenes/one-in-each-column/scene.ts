import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type ColumnsModel, type ColumnsParams, GUESSES, model, shotOf } from "./math";
import { pairsOf, SETTINGS } from "./math/columns";
import { Overlay } from "./overlay";

type ColumnsBeat = Beat<ColumnsParams, ColumnsModel>;
type Caption = ColumnsBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): ColumnsBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): ColumnsBeat => ({ duration, caption });
const quiet = (beats: readonly ColumnsBeat[]): ColumnsBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const settings = "A program has three settings.";
const takes = "A function gives a value for each.";
const five = "Result type: one of five values.";
const wrong = "Then size can be on. That is wrong.";

const own = "Now each name has its own values.";
const result = "So each name has its own type.";
const picks = "A function picks one in each.";
const missing = "No pick for sound: not a function.";
const whole = "One in each column: a function.";
const depends = "The type depends on the name.";

const sizes = "How many functions are there?";
const twelve = "2 times 3 times 2: there are 12.";

const change = "A message changes one setting.";
const pair = "It is a pair: a name and a value.";
const ask = "How many such pairs are there?";
const reply = ({ guess }: ColumnsModel): string =>
  guess === null
    ? "One pick in all: 2 + 3 + 2 is 7."
    : guess === pairsOf(SETTINGS).length
      ? "Right: 2 plus 3 plus 2 is 7."
      : "No: 2 plus 3 plus 2 is 7.";
const twice = "The word on is in two pairs.";

const statements = "A column can also hold proofs.";
const four = "4 is even, because it is 2 × 2.";
const none = "5 has no proof: an empty column.";
const all = "“All are even” needs one in each.";
const never = "5 has none, so “all” has no proof.";
const some = "“Some are even” needs only one.";
const both = "“Some”: one proof for 4, one for 6.";
const rule = "n + n is even, for each n.";

const now = "Now pick the values.";
const explore = ({ kind, picked, missing: open, fits }: ColumnsModel): string => {
  switch (kind) {
    case "function":
      return "One in each column: a function.";
    case "pair":
      return `One pick: the pair ${picked.map(({ name, value }) => `${name} ${value}`).join("")}.`;
    case "open":
      return `No pick for ${open.join("")}: ${fits} functions fit.`;
    case "nothing":
      return "Nothing is picked yet.";
  }
};

const pick = (name: string, initial: number) =>
  ({
    initial,
    snap: true,
    control: {
      kind: "direct",
      min: 0,
      max: SETTINGS.find((setting) => setting.name === name)?.values.length ?? 1,
    },
  }) as const;

/**
 * A type that depends on a value: each name has its own column of values. A function picks one in
 * each column, and a pair is one pick in all columns.
 */
export const scene = defineScene<ColumnsParams, ColumnsModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "How many such pairs are there?",
        min: 1,
        max: GUESSES.length,
        options: GUESSES.map((count) => `${count}`),
      },
    },
    wifi: pick("wifi", 1),
    size: pick("size", 2),
    sound: pick("sound", 0),
  },
  steps: [
    {
      id: "common",
      title: "One type for all results",
      controls: [],
      beats: [
        rest(2.4, settings),
        go(1, "one type", takes),
        go(0.9, "picks", takes),
        rest(1.6, takes),
        rest(2.4, five),
        go(0.9, "wrong", wrong),
        rest(1.6, wrong),
        go(0.5, "125", wrong),
        rest(3.4, wrong),
      ],
    },
    {
      id: "own",
      title: "A type for each name",
      controls: [],
      beats: [
        go(1.8, "own columns", own),
        rest(1.4, own),
        go(0.5, "code", result),
        rest(4, result),
        go(0.9, "pick wifi", picks),
        go(0.9, "pick size", picks),
        rest(2.4, picks),
        go(0.6, "no sound", missing),
        rest(3.6, missing),
        go(0.9, "pick sound", whole),
        rest(1.8, whole),
        go(0.6, "function", depends),
        rest(3, depends),
      ],
    },
    {
      id: "count",
      title: "How many functions?",
      controls: [],
      beats: [
        go(1.2, "sizes", sizes),
        rest(1.8, sizes),
        go(2.4, "12", twelve),
        rest(1, twelve),
        go(0.5, "cards", twelve),
        rest(3.6, twelve),
      ],
    },
    {
      id: "pair",
      title: "Only one value",
      controls: ["guess"],
      beats: [
        ...quiet([
          go(1.2, "change", change),
          rest(1.8, change),
          go(0.5, "pair", pair),
          rest(3.2, pair),
          go(0.5, "ask", ask),
        ]),
        { ...rest(12, ask), ask: "guess" as const },
        go(0.8, "plus", reply),
        rest(0.4, reply),
        go(1.8, "7", reply),
        rest(1.4, reply),
        ...quiet([go(0.9, "twice", twice), rest(3, twice)]),
      ],
    },
    {
      id: "proofs",
      title: "Statements and proofs",
      controls: [],
      beats: [
        go(1.4, "statements", statements),
        rest(1.8, statements),
        go(0.9, "4 is even", four),
        rest(3.4, four),
        go(0.7, "5 is not", none),
        rest(2.2, none),
        go(0.9, "for all", all),
        rest(1.6, all),
        go(0.8, "0", never),
        rest(1.8, never),
        go(0.9, "there is", some),
        rest(1.6, some),
        go(0.8, "2", both),
        rest(2.2, both),
        go(1, "rule", rule),
        rest(1, rule),
        go(1, "rule picks", rule),
        rest(4, rule),
      ],
    },
    {
      id: "try",
      title: "Pick the values",
      controls: ["wifi", "size", "sound"],
      beats: [...quiet([go(1.4, "back", now), go(1.8, "try", now)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
