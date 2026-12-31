import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type FenceModel, type FenceParams, model } from "./math";
import { HOLE, SETS } from "./math/board";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { WIDE } from "./math/form";
import { Overlay } from "./overlay";

type FenceBeat = Beat<FenceParams, FenceModel>;
type Caption = FenceBeat["caption"];

/** The picture goes to a shot. The model gives the shot its soft start. */
const go = (duration: number, shot: string, caption: Caption): FenceBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): FenceBeat => ({ duration, caption });
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly FenceBeat[]): readonly FenceBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const board = "A robot stands on a board.";
const steps = "It has three kinds of steps.";
const hole = "Here is a hole.";
const ever = "Can the robot ever fall in?";

const run = "One run of four steps: no fall.";
const only = "But this is only one run of many.";
const many = ({ runs }: FenceModel): string => `Ten steps: ${runs} different runs.`;
const on = "And each run can go on: no end.";
const nobody = "So nobody can try all runs.";

const choose = "We need a set that no step leaves.";
const all = "First try: all but the hole.";
const ask = "How many steps leave the set?";
const reply = ({ guess }: FenceModel): string => {
  const isRight = ANSWERS[guess - 1] === "Three";
  return `${guess === 0 ? "Three" : isRight ? "Right, three" : "No, three"}: one of each kind.`;
};
const there = "No run comes to these 3 points.";
const cannot = "But we look only at single steps.";
const nothing = "So the check fails: no answer.";

const fence = "Another set: under this fence.";
const along = "Two steps go along the fence.";
const away = "The third step goes away from it.";
const closed = "So no step leads out of the set.";
const stays = "It starts in, and each step stays in.";
const never = "So no run of any length falls in.";

const rows = "It comes only to these rows.";
const small = "Too small: the third step leads out.";
const more = "The fence holds more. That is fine.";
const large = "Too large: now the hole is in.";

const program = "A program runs in steps, too.";
const stuck = "The hole: the program is stuck.";
const typed = "Under the fence: the types fit.";
const rules = "No step leads out: never stuck.";
const errors = "Other errors can still happen.";

const explore = ({ isFirst, passes, fall }: FenceModel): string => {
  if (isFirst) {
    return "Click a point to move the hole.";
  }
  if (fall !== null) {
    return `It can fall in, with ${fall} ${fall === 1 ? "step" : "steps"}.`;
  }
  return passes ? "The robot never falls in." : "No answer. Try another set.";
};

const direct = (initial: number, min: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min, max } }) as const;

/**
 * A robot, a hole, and a set of points. The arrows of the steps go along the fence or away from it, so no
 * run comes behind it. In the last step, a person chooses the set and moves the hole.
 */
export const scene = defineScene<FenceParams, FenceModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    set: direct(0, 0, SETS.length - 1),
    holeX: direct(HOLE[0], -WIDE.columns, WIDE.columns),
    holeY: direct(HOLE[1], -WIDE.rows, WIDE.rows),
  },
  steps: [
    {
      id: "robot",
      title: "A robot",
      controls: [],
      beats: [
        rest(2, board),
        go(1.4, "steps", steps),
        rest(2.6, steps),
        go(0.6, "hole", hole),
        rest(1.2, hole),
        rest(2, ever),
      ],
    },
    {
      id: "runs",
      title: "Try its runs",
      controls: [],
      beats: [
        go(3.4, "run", run),
        rest(0.8, run),
        go(0.8, "home", only),
        rest(1.6, only),
        go(2, "many", many),
        rest(2.8, many),
        go(0.5, "on", on),
        rest(3, on),
        rest(2, nobody),
      ],
    },
    {
      id: "set",
      title: "Choose a set",
      controls: ["guess"],
      beats: [
        ...quiet([
          go(0.8, "all", choose),
          rest(1.4, choose),
          go(0.5, "in and out", all),
          rest(2.4, all),
          go(0.8, "ask", ask),
        ]),
        { ...rest(12, ask), ask: "guess" as const },
        go(1, "into", reply),
        rest(2.4, reply),
        go(0.6, "there", there),
        rest(1.8, there),
        go(0.5, "single", cannot),
        rest(2.6, cannot),
        rest(2, nothing),
      ],
    },
    {
      id: "fence",
      title: "A fence",
      controls: [],
      beats: [
        go(1.6, "fence", fence),
        rest(1.4, fence),
        go(1, "along", along),
        rest(2.8, along),
        go(0.8, "away", away),
        rest(2, away),
        go(0.6, "closed", closed),
        rest(3.4, closed),
        go(0.5, "clear", stays),
        go(3, "never", stays),
        go(0.5, "answer", never),
        rest(3, never),
      ],
    },
    {
      id: "other-sets",
      title: "Other sets",
      controls: [],
      beats: [
        go(1.2, "rows", rows),
        rest(2.8, rows),
        go(1.2, "one row", small),
        rest(2.4, small),
        go(1.4, "more", more),
        rest(3, more),
        go(1.6, "too far", large),
        rest(2.2, large),
      ],
    },
    {
      id: "program",
      title: "A program",
      controls: [],
      beats: [
        go(1.4, "program", program),
        rest(1.8, program),
        go(0.6, "stuck", stuck),
        rest(3.4, stuck),
        go(0.6, "typed", typed),
        rest(3.4, typed),
        go(0.6, "rules", rules),
        rest(3.6, rules),
        go(0.5, "errors", errors),
        rest(3, errors),
      ],
    },
    {
      id: "try",
      title: "Your turn",
      controls: ["set", "holeX", "holeY"],
      beats: [...quiet([go(0.5, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
