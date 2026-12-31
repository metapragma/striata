import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, type FunctionModel, type FunctionParams, model, OWN, shotOf } from "./math";
import { Overlay } from "./overlay";

type FunctionBeat = Beat<FunctionParams, FunctionModel>;
type Caption = FunctionBeat["caption"];

/** The picture goes to a shot. The film has the soft start and the soft end. */
const go = (duration: number, shot: string, caption: Caption): FunctionBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): FunctionBeat => ({ duration, caption });
const quiet = (beats: readonly FunctionBeat[]): FunctionBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const makes = "Block m makes a box with a 7.";
const gives = "Its result is 8.";
const leaves = "8 leaves, and m frees its box.";

const leads = "A pointer still needs the box.";
const stays = "Its type names m, so it must stay.";

const remembers = "f adds the 7 in the box to x.";
const silent = "But the type of f does not name m.";
const ask = "After the block, what is f(1)?";
const reply = ({ said }: FunctionModel): string =>
  said === null
    ? "It goes wrong: the box is empty."
    : said === ANSWERS.at(-1)
      ? "Right: the box is empty."
      : "No, the box is empty.";
const collector = "Nobody saw it before the call.";

const effect = "This effect says what f may read.";
const kept = "The type names m, so f must stay.";
const inside = "So call f in the block.";
const repaired = "Then 8 may leave.";

const may = "f(1) would not read the box.";
const mayStays = "But f may read it, so f must stay.";
const holds = "f holds p but never reads the box.";
const held = "So f may leave.";

const explore = ({ own: { isRefused, uses } }: FunctionModel): string =>
  isRefused
    ? "Refused: the type names m."
    : uses.includes(null)
      ? "Allowed, but a call goes wrong."
      : "Allowed, and nothing goes wrong.";

const direct = (initial: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min: 0, max } }) as const;

/**
 * A block frees its memory at its end. A number may leave, and a pointer may not: its type says where it
 * leads. A function can have the same pointer, but its type does not say it, until an effect does.
 */
export const scene = defineScene<FunctionParams, FunctionModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    value: direct(OWN.value, 4),
    effects: direct(OWN.effects, 1),
  },
  steps: [
    {
      id: "block",
      title: "A block frees its box",
      controls: [],
      beats: [
        rest(0.8, makes),
        go(2, "made", makes),
        rest(3, makes),
        go(1.8, "given", gives),
        rest(2.6, gives),
        go(0.6, "typed", gives),
        rest(2.4, gives),
        go(2, "left", leaves),
        rest(1.2, leaves),
        go(1.4, "used", leaves),
        rest(2, leaves),
      ],
    },
    {
      id: "pointer",
      title: "A pointer has a type",
      controls: [],
      beats: [
        go(1.6, "pointer", leads),
        go(1.6, "leads", leads),
        rest(3, leads),
        go(1.6, "stays", stays),
        rest(3.4, stays),
      ],
    },
    {
      id: "function",
      title: "A function has a pointer, too",
      controls: ["guess"],
      beats: [
        ...quiet([
          go(1.6, "plain", remembers),
          go(1.6, "remembers", remembers),
          rest(3, remembers),
          go(0.6, "silent", silent),
          rest(2.8, silent),
          go(0.8, "ask", ask),
        ]),
        { ...rest(12, ask), ask: "guess" as const },
        go(1.8, "leaves", reply),
        go(2, "wrong", reply),
        rest(3, reply),
        ...quiet([go(0.6, "collector", collector), rest(3.2, collector)]),
      ],
    },
    {
      id: "effect",
      title: "The arrow says it",
      controls: [],
      beats: [
        go(1.6, "effect", effect),
        go(1, "named", effect),
        rest(3, effect),
        go(1.6, "kept", kept),
        rest(2.6, kept),
        go(1.6, "inside", inside),
        go(1.8, "called", inside),
        rest(2, inside),
        go(2.6, "repaired", repaired),
        rest(1.6, repaired),
      ],
    },
    {
      id: "edge",
      title: "Two cases at the edge",
      controls: [],
      beats: [
        go(1.6, "may", may),
        rest(3, may),
        go(1.6, "may stays", mayStays),
        rest(3.4, mayStays),
        go(1.6, "holds", holds),
        rest(3, holds),
        go(2.4, "held", held),
        rest(2.8, held),
        go(0.5, "rust", held),
        rest(3.2, held),
      ],
    },
    {
      id: "try",
      title: "Choose what leaves the block",
      controls: ["value", "effects"],
      beats: [...quiet([go(1.4, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
