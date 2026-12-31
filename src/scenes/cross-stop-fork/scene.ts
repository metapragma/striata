import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, type MovesModel, type MovesParams, model, shotOf } from "./math";
import { Overlay } from "./overlay";

type MovesBeat = Beat<MovesParams, MovesModel>;
type Caption = MovesBeat["caption"];

/** The picture goes to a shot. The film has the soft start and the soft end. */
const go = (duration: number, shot: string, caption: Caption): MovesBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): MovesBeat => ({ duration, caption });
const quiet = (beats: readonly MovesBeat[]): MovesBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const two = "This function gets two coins.";
const line = "A line goes from a name to its use.";
const crossed = "The lines cross. No coin is lost.";

const cross = "This is the first move: a cross.";
const stop = "Here, the line of b stops.";
const fork = "Here, the line of a forks.";
const all = "Ordinary code may do all three.";

const four = "4 functions can fill two places.";
const noFork = "Forbid the fork, and 2 stay.";
const ask = "And if we forbid only the stop?";
const reply = ({ said }: MovesModel): string =>
  `${said === null ? "Also" : said === "2" ? "Right," : "No,"} 2. If a forks, b must stop.`;
const none = "Forbid all three, and 1 stays.";

const ordinary = "A type system sets these switches.";
const affine = "No fork: each name at most once.";
const relevant = "No stop: each name at least once.";
const linearType = "No stop, no fork: exactly once.";
const ordered = "And no cross: also in order.";

const branches = "This code has a and b two times.";
const run = "Is it a fork? No: only one way runs.";
const each = "Each way uses each name once.";

const explore = ({ own: { all: count, left, size } }: MovesModel): string => {
  if (left > 0) {
    return `${left} of ${count} functions ${left === 1 ? "stays" : "stay"}.`;
  }
  return size === 1 ? "None: one coin has no place." : "None: one place has no coin.";
};

const direct = (initial: number, min: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min, max } }) as const;

/**
 * A line from each name to each of its uses can cross another line, stop, or fork. If a type system
 * forbids the stop and the fork, each value is used exactly once.
 */
export const scene = defineScene<MovesParams, MovesModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    cross: direct(1, 0, 1),
    stop: direct(1, 0, 1),
    fork: direct(1, 0, 1),
    places: direct(2, 1, 3),
  },
  steps: [
    {
      id: "lines",
      title: "A line from a name to its use",
      controls: [],
      beats: [
        rest(3, two),
        go(1.2, "line of a", line),
        rest(0.6, line),
        go(1.2, "line of b", line),
        rest(1.4, line),
        go(0.5, "crossed", crossed),
        rest(3.4, crossed),
      ],
    },
    {
      id: "moves",
      title: "Three moves",
      controls: [],
      beats: [
        go(1.4, "cross", cross),
        rest(1.6, cross),
        go(1.6, "stop", stop),
        rest(2.8, stop),
        go(1.6, "fork", fork),
        rest(2.8, fork),
        go(0.5, "all three", all),
        rest(3.2, all),
      ],
    },
    {
      id: "count",
      title: "Forbid a move, and count",
      controls: ["guess"],
      beats: [
        ...quiet([
          go(1.4, "one of four", four),
          go(2, "four", four),
          rest(2.2, four),
          go(0.9, "no fork", noFork),
          rest(3.2, noFork),
          go(0.9, "ask", ask),
        ]),
        { ...rest(12, ask), ask: "guess" as const },
        go(1, "no stop", reply),
        rest(4, reply),
        ...quiet([go(0.9, "no move", none), rest(3.2, none)]),
      ],
    },
    {
      id: "systems",
      title: "Settings with a name",
      controls: [],
      beats: [
        go(1.6, "ordinary", ordinary),
        rest(2.4, ordinary),
        go(0.8, "affine", affine),
        rest(3.4, affine),
        go(0.8, "relevant", relevant),
        rest(3.2, relevant),
        go(0.8, "linear", linearType),
        rest(3.2, linearType),
        go(0.8, "ordered", ordered),
        rest(3.4, ordered),
      ],
    },
    {
      id: "if",
      title: "Two ways through the code",
      controls: [],
      beats: [
        go(1, "if", branches),
        rest(2.2, branches),
        go(0.8, "ways", run),
        go(1.6, "runs", run),
        rest(2, run),
        go(0.5, "one run", each),
        rest(3.4, each),
      ],
    },
    {
      id: "try",
      title: "Set the switches",
      controls: ["cross", "stop", "fork", "places"],
      beats: [...quiet([go(1.6, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
