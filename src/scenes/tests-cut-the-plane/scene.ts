import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type CutModel, type CutParams, model, NO_RUN, shotOf } from "./math";
import { INDEXES, LENGTHS } from "./math/runs";
import { Overlay } from "./overlay";

type CutBeat = Beat<CutParams, CutModel>;
type Caption = CutBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): CutBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): CutBeat => ({ duration, caption });
const quiet = (beats: readonly CutBeat[]): CutBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const array = "This array has 3 cells.";
const names = "Their numbers are 0, 1 and 2.";
const two = "Read cell 2: it is there.";
const three = "Read cell 3: there is no cell 3.";

const program = "Now a program reads a cell.";
const index = "The index can be any number.";
const length = "And the array can have any length.";
const each = "Each number is one run.";
const without = (m: CutModel): string => `${m.without} of these runs find no cell.`;

const low = "First test: is index 0 or more?";
const stops = "If not, the run stops here.";
const less = "Second test: is index below length?";
const finds = "Each run that is left finds a cell.";
const safe = "So the read is safe in each run.";
const noRun = "And we did not run the program.";

const other = "Now with ≤ in the second test.";
const ask = "Which arrays have a bad run now?";
const reply = ({ guess }: CutModel): string => {
  switch (guess) {
    case "each":
      return "Right. Each array has a bad run.";
    case "none":
    case "empty":
      return "No, each array has a bad run.";
    case null:
      return "Each array has a bad run.";
  }
};
const atThree = "Length 3: index 3 passes the test.";
const enough = "One bad run is enough to say no.";

const again = "Back to index < length.";
const none = "Now no bad run is left.";
const all = "The same is true for all numbers.";
const type = "A type can keep what the tests say.";
const knows = "Then the compiler knows: it is safe.";

const explore = ({ bad, run, untouched }: CutModel): string => {
  if (run !== null) {
    switch (run.outcome) {
      case "stops":
        return "A test stops this run.";
      case "finds":
        return `Length ${run.length}: cell ${run.index} is there.`;
      case "fails":
        return `Length ${run.length}: there is no cell ${run.index}.`.replace("-", "−");
    }
  }
  if (untouched) {
    return "Choose tests, or click a number.";
  }
  return bad === 0 ? "No bad run is left: it is safe." : `${bad} bad runs are left.`;
};

const direct = (initial: number, min: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min, max } }) as const;

/**
 * Why a read is safe. The picture has all pairs of an index and a length. Each test cuts away some
 * of them, and the read is safe if every pair that is left lies on a cell.
 */
export const scene = defineScene<CutParams, CutModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which arrays have a bad run now?",
        min: 1,
        max: 3,
        options: ["None", "Only the empty one", "Each one"],
      },
    },
    low: direct(0, 0, 1),
    upper: direct(0, 0, 2),
    runIndex: direct(0, INDEXES[0] ?? 0, INDEXES.at(-1) ?? 0),
    runLength: direct(NO_RUN, NO_RUN, LENGTHS.at(-1) ?? 0),
  },
  steps: [
    {
      id: "array",
      title: "One array",
      controls: [],
      beats: [
        rest(2.4, array),
        rest(2.4, names),
        go(0.8, "two", two),
        rest(1.8, two),
        go(0.8, "three", three),
        rest(3.4, three),
      ],
    },
    {
      id: "runs",
      title: "All runs",
      controls: [],
      beats: [
        go(1.4, "program", program),
        rest(1, program),
        go(1, "row", index),
        rest(1.4, index),
        go(1.6, "rows", length),
        rest(1.2, length),
        go(0.5, "each", each),
        rest(3.2, each),
        go(0.6, "count", without),
        rest(2.4, without),
      ],
    },
    {
      id: "tests",
      title: "Two tests",
      controls: [],
      beats: [
        go(0.6, "low line", low),
        rest(1.9, low),
        go(1.8, "low", stops),
        rest(1.2, stops),
        go(0.6, "less line", less),
        rest(2, less),
        go(2, "less", finds),
        rest(1.6, finds),
        rest(2.4, safe),
        go(0.5, "compiler", noRun),
        rest(2.6, noRun),
      ],
    },
    {
      id: "sign",
      title: "One other sign",
      controls: ["guess"],
      beats: [
        ...quiet([
          go(1.2, "less back", other),
          go(0.8, "other", other),
          rest(1, other),
          rest(0.4, ask),
        ]),
        { ...rest(12, ask), ask: "guess" as const },
        go(1.8, "at most", reply),
        rest(1.6, reply),
        ...quiet([
          go(0.5, "length three", atThree),
          rest(2.2, atThree),
          go(0.5, "enough", enough),
          rest(2.4, enough),
        ]),
      ],
    },
    {
      id: "all-numbers",
      title: "For all numbers",
      controls: [],
      beats: [
        go(0.8, "at most back", again),
        go(0.6, "again", again),
        go(1.6, "less again", again),
        rest(1.8, none),
        go(0.5, "all numbers", all),
        rest(3.4, all),
        go(0.5, "type", type),
        rest(3.8, type),
        go(0.5, "few", knows),
        rest(2.6, knows),
      ],
    },
    {
      id: "try",
      title: "Change the tests",
      controls: ["low", "upper", "runIndex", "runLength"],
      beats: [...quiet([go(0.25, "try", explore)]), rest(5.75, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
