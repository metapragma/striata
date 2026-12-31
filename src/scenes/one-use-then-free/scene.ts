import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, type FreeModel, type FreeParams, model, shotOf } from "./math";
import { Overlay } from "./overlay";

type FreeBeat = Beat<FreeParams, FreeModel>;
type Caption = FreeBeat["caption"];

/** The picture goes to a shot. The film has the soft start and the soft end. */
const go = (duration: number, shot: string, caption: Caption): FreeBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): FreeBeat => ({ duration, caption });
const quiet = (beats: readonly FreeBeat[]): FreeBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const boxes = "This program makes two boxes.";
const reads = "print(a) reads the box of a.";

const ask = "May we free the box of a now?";
const reply = ({ said }: FreeModel): string =>
  said === null
    ? "The later lines decide."
    : said === "not known"
      ? "Right: the later lines decide."
      : "Not quite: the later lines decide.";
const free = "Free it, and the right end fails.";
const keep = "Keep it: at the left, a box stays.";

const rule = "Rule: use each name exactly once.";
const only = "Now the only use is the last use.";
const frees = "So each use can free its box.";
const unused = "Without a use, the box stays.";

const holds = "Here, a function takes the box.";
const call = "A call of f uses the box.";
const second = "The second call finds no box.";
const once = "So f must be called exactly once.";

const open = "A file has more than one use.";
const write = "So a write gives it a new name.";
const close = "After the close, no name is left.";

const explore = ({ own }: FreeModel): string => {
  const wrong = own.filter(({ uses }) => uses !== 1);
  const [one] = wrong;
  if (one === undefined) {
    return "Each name has exactly one use.";
  }
  return wrong.length === 2
    ? "Both names break the rule."
    : `${one.name} has ${one.uses === 0 ? "no use" : `${one.uses} uses`}.`;
};

const line = (initial: number) =>
  ({ initial, snap: true, control: { kind: "direct", min: 0, max: 1 } }) as const;

/**
 * If a type says that each name has exactly one use, this use is also the last one. So a program can free
 * the box at this use, and nobody asks for the box later.
 */
export const scene = defineScene<FreeParams, FreeModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    line3: line(1),
    line4: line(1),
    line5: line(0),
    line6: line(0),
  },
  steps: [
    {
      id: "boxes",
      title: "Each line makes or uses a box",
      controls: [],
      beats: [
        rest(1.6, boxes),
        go(1.2, "line 1", boxes),
        go(1.2, "line 2", boxes),
        rest(2.8, boxes),
        go(1.2, "line 3", reads),
        rest(2.4, reads),
      ],
    },
    {
      id: "ends",
      title: "May we free the box?",
      controls: ["guess"],
      beats: [
        ...quiet([go(0.9, "ask", ask)]),
        { ...rest(12, ask), ask: "guess" as const },
        go(1.6, "ends", reply),
        go(0.5, "choice", reply),
        rest(3.6, reply),
        ...quiet([go(2.4, "free", free), rest(2.6, free), go(1.6, "keep", keep), rest(3, keep)]),
      ],
    },
    {
      id: "rule",
      title: "One use for each name",
      controls: [],
      beats: [
        go(1.6, "rule", rule),
        rest(3.2, rule),
        go(1.6, "one use", only),
        rest(2, only),
        go(0.8, "frees", frees),
        rest(3, frees),
        go(1.2, "unused", unused),
        rest(3.4, unused),
      ],
    },
    {
      id: "function",
      title: "A function that holds a box",
      controls: [],
      beats: [
        go(1.8, "function", holds),
        go(1.4, "holds", holds),
        rest(2, holds),
        go(1.2, "call", call),
        rest(1.6, call),
        go(1.6, "second call", second),
        rest(3, second),
        go(0.6, "one call", once),
        rest(2.4, once),
      ],
    },
    {
      id: "file",
      title: "A new name after a write",
      controls: [],
      beats: [
        go(1.8, "open", open),
        rest(1.6, open),
        go(1.4, "write", write),
        rest(3, write),
        go(1.4, "close", close),
        rest(3, close),
        go(0.5, "lent", close),
        rest(3, close),
      ],
    },
    {
      id: "try",
      title: "Set the lines on or off",
      controls: ["line3", "line4", "line5", "line6"],
      beats: [...quiet([go(1.6, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
