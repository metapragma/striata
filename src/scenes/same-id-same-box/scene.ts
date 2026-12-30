import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, type BoxModel, type BoxParams, model } from "./math";
import { shotOf } from "./math/film";
import { RULE_IDS } from "./math/rules";
import { Overlay } from "./overlay";

type BoxBeat = Beat<BoxParams, BoxModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: BoxBeat["caption"]): BoxBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: BoxBeat["caption"]): BoxBeat => ({ duration, caption });
const closed = (beats: readonly BoxBeat[]): BoxBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const join = "Which pilot flies which flight?";
const memory = (m: BoxModel): string => `The memory holds only ${m.memory} pilots.`;
const readAll = "Read all flights to find theirs.";
const next = "Next 2 pilots: read all again.";
const hundred = "With 100 loads, it is 100 times.";

const boxes = "So first, put the rows in boxes.";
const divide = (m: BoxModel): string => `Divide the id by ${m.boxes}. Take the rest.`;
const isBox = "The rest is the number of the box.";
const busy = (m: BoxModel): string =>
  `${m.busy.name} has ${m.busy.flights} flights with id ${m.busy.id}.`;
const where = (m: BoxModel): string => `Which box gets these ${m.busy.flights} flights?`;
const reply = ({ guess, busy: { flights, box } }: BoxModel): string =>
  `${guess === "right" ? "Right: all" : guess === "wrong" ? "No, all" : "All"} ${flights} go to box ${box}.`;
const same = "The same id has the same rest.";
const others = "Do the same for all flights.";

const lines = "Join each flight to its pilot.";
const none = "No line leaves its box.";
const alone = "So join one box at a time.";
const shares = ({ shared, busy: { box } }: BoxModel): string =>
  `Ids ${shared.join(" and ")} share box ${box}.`;
const compare = "So still compare the ids.";
const lastBox = "Now each flight is read 2 times.";
const still = "With 100 loads, it is still 2.";
const name = "This is a hash join.";

const dealt = "Now deal the flights out in turn.";
const leave = (m: BoxModel): string => `${m.dealt} lines leave their box.`;
const lost = "A join box by box loses them.";
const larger = (m: BoxModel): string => `Or ask for ids above ${m.busy.id}, not equal.`;
const each = "Now the partners are in each box.";
const equalOnly = "Boxes work only for equal ids.";

const machines = "Now each box is a machine.";
const parallel = "They all work at the same time.";
const waits = (m: BoxModel): string => `But all must wait for machine ${m.busy.machine}.`;
const piece = (m: BoxModel): string => `${m.busy.name}'s flights are one piece.`;
const another = "Another function moves the piece.";
const never = "No function of the id can cut it.";

const count = "Now only count the flights per id.";
const own = "First, each adds up its own rows.";
const travel = "Then only the totals travel.";
const million = (m: BoxModel): string => `A million flights: still ${m.busy.totals} totals.`;

const choose = "Choose a rule for each table.";
const result = ({ rules: { chosen, kind, leaving } }: BoxModel): string =>
  !chosen
    ? choose
    : kind === "same"
      ? `The same function: ${leaving} lines leave.`
      : kind === "different"
        ? `Two functions: ${leaving} lines leave.`
        : `In turn ignores the id: ${leaving} leave.`;

/**
 * Why each box can be joined alone. The rows keep their form on their way, and
 * the lines between equal ids never leave a box if the box follows from the id.
 */
export const scene = defineScene<BoxParams, BoxModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which box gets these 4 flights?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    pilotRule: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: RULE_IDS.length },
    },
    flightRule: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: RULE_IDS.length },
    },
  },
  steps: [
    {
      id: "memory",
      title: "Too big for the memory",
      controls: [],
      beats: [
        rest(2.8, join),
        go(0.9, "load 1", memory),
        rest(1.4, memory),
        go(2.6, "read 1", readAll),
        rest(0.5, readAll),
        go(0.7, "load 2", next),
        go(1.9, "read 2", next),
        go(0.7, "load 3", next),
        go(1.6, "read 3", next),
        rest(0.3, next),
        go(0.7, "all loads", hundred),
        rest(2.4, hundred),
      ],
    },
    {
      id: "boxes",
      title: "Same id, same box",
      controls: ["guess"],
      beats: [
        ...closed([
          go(1.3, "boxes", boxes),
          rest(0.9, boxes),
          go(0.6, "divide 1", divide),
          rest(1.9, divide),
          go(1, "put 1", isBox),
          rest(1, isBox),
          ...[2, 3, 4, 5, 6].flatMap((i) => [
            go(0.45, `divide ${i}`, isBox),
            go(0.7, `put ${i}`, isBox),
          ]),
          go(1, "ask", busy),
          rest(1.5, busy),
        ]),
        { ...rest(12, where), ask: "guess" as const },
        go(0.4, "answer", reply),
        rest(1.2, reply),
        go(2.6, "put busy", same),
        rest(1, same),
        go(2.6, "put flights", others),
        rest(0.4, others),
      ],
    },
    {
      id: "join",
      title: "Join box by box",
      controls: [],
      beats: [
        go(0.8, "lines, ready", lines),
        go(1.8, "lines", lines),
        rest(0.3, lines),
        go(0.6, "no line leaves", none),
        rest(2.6, none),
        go(0.9, "memory 0", alone),
        go(0.7, "join 0", alone),
        rest(0.4, alone),
        go(0.7, "memory 1", shares),
        rest(1.2, shares),
        go(1.7, "join 1", compare),
        rest(0.6, compare),
        go(0.7, "memory 2", lastBox),
        go(1, "join 2", lastBox),
        go(0.7, "two times", lastBox),
        rest(1.6, lastBox),
        rest(3, still),
        rest(2.8, name),
      ],
    },
    {
      id: "break",
      title: "When it breaks",
      controls: [],
      beats: [
        go(1.2, "back", dealt),
        go(2.4, "dealt", dealt),
        go(0.7, "leaving", leave),
        rest(2, leave),
        rest(2.4, lost),
        go(1.4, "not equal", larger),
        rest(1, larger),
        go(1.2, "larger", each),
        rest(1.6, each),
        rest(2.6, equalOnly),
      ],
    },
    {
      id: "busy",
      title: "One busy id",
      controls: [],
      beats: [
        go(1.1, "machines", machines),
        rest(1, machines),
        rest(2.4, parallel),
        go(0.6, "busy", waits),
        rest(2, waits),
        go(0.9, "piece", piece),
        rest(1.5, piece),
        go(2, "other rule", another),
        rest(1, another),
        rest(1.8, never),
        go(0.6, "copies", never),
        rest(3.4, never),
      ],
    },
    {
      id: "totals",
      title: "Add up first",
      controls: [],
      beats: [
        go(1.6, "spread", count),
        rest(1.4, count),
        go(1.1, "own totals", own),
        rest(1.4, own),
        go(0.05, "own totals, alone", travel),
        go(1.2, "total 1", travel),
        go(0.05, "sum 1", travel),
        go(1.1, "total 2", travel),
        go(0.5, "sum 2", travel),
        go(1.1, "total 3", travel),
        go(0.5, "sum 3", travel),
        go(2.4, "first totals", million),
        go(0.9, "later totals", million),
        go(0.5, "all sums", million),
        rest(2.4, million),
      ],
    },
    {
      id: "try",
      title: "Choose the rules",
      controls: ["pilotRule", "flightRule"],
      beats: [...closed([go(1.4, "try", choose)]), rest(6, result)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
