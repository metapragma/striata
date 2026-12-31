import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { GUESSES, type LinesModel, type LinesParams, model, shotOf } from "./math";
import { BUTTONS } from "./math/film";
import { LISTS, oneOf, SPLITS, twoOf } from "./math/queue";
import { Overlay } from "./overlay";

type LinesBeat = Beat<LinesParams, LinesModel>;
type Caption = LinesBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): LinesBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): LinesBeat => ({ duration, caption });
const quiet = (beats: readonly LinesBeat[]): LinesBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const modules = "Two modules hold a queue of jobs.";
const same = "A user presses the same buttons.";
const bothX = "Both say: the first job is x.";
const takes = "After “take”, both say y.";
const endless = "Is this true for each run?";

const inside = "Inside, they are not equal.";
const front = "“take” removes the first job.";
const back = "“add y” puts y at the end.";
const turned = "If the front is empty, all jobs move.";
const took = "Then the first job goes.";

const lines = "Same jobs, same order: a line.";
const partners = "One list can have three partners.";

const start = "Both modules start on a line.";
const adds = "“add x” takes each line to a line.";
const addsToo = "The same is true for “add y”.";
const allTake = "It is also true for “take”.";
const reads = "Both ends of a line say the same.";
const answer = "So no user can tell them apart.";

const wrong = "Module 2 gets a wrong “take”.";
const ask = "When does it break a line?";
const reply = ({ guess }: LinesModel): string =>
  guess === null
    ? "It breaks the line from |xy."
    : guess === GUESSES.length
      ? "Right: it breaks from |xy."
      : guess === 1
        ? "No: this front list is not empty."
        : "No: one job is first and last.";
const breaks = "This “take” breaks the line.";
const seen = "Then “first” shows it: y and x.";
const allWrong = "Two of the eleven lines break.";
const noProof = "Broken lines alone prove nothing.";

const open = "Now “front” is public, too.";
const hidden = "Private lists can change freely.";

const now = "Now press the buttons.";
const explore = ({ joined, reads: said }: LinesModel): string => {
  if (said === null) {
    return joined ? "On a line: no difference to see." : "No line here. Now press “first”.";
  }
  const [one, two] = said;
  if (joined) {
    return `On a line: both say ${one}.`;
  }
  return one === two ? `No line, but both say ${one}.` : `No line: they say ${one} and ${two}.`;
};

const own = (initial: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min: 0, max } }) as const;

/**
 * Two modules with the same buttons and other data inside. Lines join their states. If each button takes
 * lines to lines, and joined states give the same read, no user can tell the modules apart.
 */
export const scene = defineScene<LinesParams, LinesModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "From which state does “take” break a line?",
        min: 1,
        max: GUESSES.length,
        options: [...GUESSES],
      },
    },
    one: own(oneOf("xy"), LISTS.length - 1),
    two: own(twoOf("|xy"), SPLITS.length - 1),
    last: own(0, BUTTONS.length),
    wrong: own(0, 1),
  },
  steps: [
    {
      id: "user",
      title: "What a user sees",
      controls: [],
      beats: [
        rest(2.4, modules),
        go(0.8, "add x", same),
        rest(1, same),
        go(0.8, "add y", same),
        rest(2, same),
        go(0.6, "both x", bothX),
        rest(1.8, bothX),
        go(0.8, "take x", takes),
        rest(0.4, takes),
        go(0.6, "both y", takes),
        rest(1.6, takes),
        go(0.6, "endless", endless),
        rest(3, endless),
      ],
    },
    {
      id: "inside",
      title: "What is inside",
      controls: [],
      beats: [
        go(1.1, "inside", inside),
        rest(0.8, inside),
        go(0.5, "bar", inside),
        rest(3, inside),
        go(0.9, "from front", front),
        rest(1.4, front),
        go(0.9, "to back", back),
        rest(1.6, back),
        go(0.9, "turned", turned),
        rest(2.4, turned),
        go(0.9, "took", took),
        rest(1.5, took),
      ],
    },
    {
      id: "lines",
      title: "Lines between the states",
      controls: [],
      beats: [
        go(1.4, "lines", lines),
        rest(3.4, lines),
        go(0.8, "partners", partners),
        rest(3.6, partners),
      ],
    },
    {
      id: "check",
      title: "Each button, each line",
      controls: [],
      beats: [
        go(0.9, "start", start),
        rest(1.8, start),
        go(0.6, "press add x", adds),
        go(2.2, "all add x", adds),
        rest(2.2, adds),
        go(0.7, "press add y", addsToo),
        go(2.2, "all add y", addsToo),
        rest(0.8, addsToo),
        go(0.7, "press take", allTake),
        go(2.2, "all take", allTake),
        rest(1.4, allTake),
        go(1, "reads", reads),
        rest(2.6, reads),
        go(0.9, "answer", answer),
        rest(3.4, answer),
        go(0.5, "more jobs", answer),
        rest(2.6, answer),
      ],
    },
    {
      id: "wrong",
      title: "A wrong take",
      controls: ["guess"],
      beats: [
        ...quiet([go(1.2, "wrong", wrong), rest(3.6, wrong), go(0.4, "ask", ask)]),
        { ...rest(12, ask), ask: "guess" as const },
        go(0.8, "wrong add x", reply),
        rest(0.7, reply),
        go(0.8, "wrong add y", reply),
        rest(1.2, reply),
        ...quiet([
          go(1.2, "breaks", breaks),
          rest(1.8, breaks),
          go(0.7, "seen", seen),
          rest(2.4, seen),
          go(0.7, "press wrong", allWrong),
          go(2.4, "all wrong", allWrong),
          rest(3, allWrong),
          go(0.6, "no proof", noProof),
          rest(3.6, noProof),
        ]),
      ],
    },
    {
      id: "public",
      title: "Public or hidden",
      controls: [],
      beats: [go(1.2, "public", open), rest(3.8, open), go(1, "private", hidden), rest(3, hidden)],
    },
    {
      id: "try",
      title: "Press the buttons",
      controls: ["one", "two", "last", "wrong"],
      beats: [...quiet([go(1, "back", now), go(0.6, "try", now), rest(1, now)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
