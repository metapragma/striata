import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, ASKED_FLIGHTS, type BoxModel, type BoxParams, model } from "./math";
import { shotOf } from "./math/film";
import { RULE_IDS } from "./math/rules";
import { PILOTS } from "./math/tables";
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
const disk = "Both tables are on a slow disk.";
const memory = (m: BoxModel): string => `The memory holds only ${m.memory} pilots.`;
const readAll = "No index, so read all flights.";
const next = "Next load: read all flights again.";
const hundred = "With 100 loads, it is 100 reads.";

const boxes = "So write the rows to boxes on disk.";
const divide = (m: BoxModel): string => `Divide by ${m.boxes}. Take the remainder.`;
const isBox = "The remainder is the box number.";
const busy = (m: BoxModel): string =>
  `${m.busy.name} has ${m.busy.flights} flights with id ${m.busy.id}.`;
const where = (m: BoxModel): string => `Which box gets these ${m.busy.flights} flights?`;
const reply = ({ guess, busy: { flights, box } }: BoxModel): string =>
  `${guess === "right" ? "Right: all" : guess === "wrong" ? "No, all" : "All"} ${flights} go to box ${box}.`;
const same = "Equal ids have equal remainders.";
const others = "Do the same for all flights.";
const once = "Now each flight was read one time.";

const lines = "Join each flight to its pilot.";
const none = "No line leaves its box.";
const alone = "So join one box at a time.";
const shares = ({ shared, busy: { box } }: BoxModel): string =>
  `Ids ${shared.join(" and ")} share box ${box}.`;
const compare = "So still compare the ids.";
const lastBox = "Each flight is now read again.";
const still = "100 loads, 100 boxes: still 2 reads.";
const price = (m: BoxModel): string => `But with ${m.loads} loads, boxes cost more.`;
const hash = "Such a rule is a hash: a hash join.";

const dealt = "Or deal the flights out in turn.";
const leave = (m: BoxModel): string => `${m.dealt} lines leave their box.`;
const lost = "A join box by box loses them.";
const larger = (m: BoxModel): string => `Another join: ${m.busy.name} and larger ids.`;
const each = (m: BoxModel): string => `${m.busy.name}'s partners are in every box.`;
const equalOnly = "Boxes work only for equal ids.";

const machines = "Give each box its own machine.";
const waits = (m: BoxModel): string => `Machine ${m.busy.machine} works the longest.`;
const piece = (m: BoxModel): string => `${m.busy.name}'s flights are one piece.`;
const another = "Another rule moves the piece.";
const never = "No rule of the id can cut it.";
const copy = (m: BoxModel): string => `Or copy ${m.busy.name}. Then cut anywhere.`;

const count = "A new task: count flights per id.";
const anywhere = "At first they lie on any machine.";
const own = "Each machine counts its own rows.";
const meet = "Then the totals of one id meet.";
const most = (m: BoxModel): string => `At most ${m.busy.totals} totals meet for each id.`;
const million = (m: BoxModel): string => `A million flights: still at most ${m.busy.totals}.`;

const two = (m: BoxModel): string => `Two different rules: ${m.apart} lines leave.`;
const one = (m: BoxModel): string => `Both by id range: ${m.together} lines leave.`;
const choose = "Now choose a rule for each table.";
const result = ({ rules: { chosen, kind, leaving } }: BoxModel): string =>
  !chosen
    ? choose
    : kind === "same"
      ? `The same rule: ${leaving} lines leave.`
      : kind === "different"
        ? `Two rules: ${leaving} lines leave.`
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
        label: `Which box gets these ${ASKED_FLIGHTS} flights?`,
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
        rest(2.2, join),
        rest(2.15, disk),
        go(0.9, "load 1", memory),
        rest(1.2, memory),
        go(2.4, "read 1", readAll),
        rest(0.3, readAll),
        go(0.7, "load 2", next),
        go(1.6, "read 2", next),
        go(0.7, "load 3", next),
        go(1.4, "read 3", next),
        rest(0.3, next),
        go(0.7, "all loads", hundred),
        rest(1.8, hundred),
      ],
    },
    {
      id: "boxes",
      title: "Same id, same box",
      controls: ["guess"],
      beats: [
        ...closed([
          go(1.2, "boxes", boxes),
          rest(1.1, boxes),
          go(0.6, "divide 1", divide),
          rest(1.55, divide),
          go(0.9, "put 1", isBox),
          rest(0.7, isBox),
          ...PILOTS.slice(1).flatMap((_, i) => [
            go(0.4, `divide ${i + 2}`, isBox),
            go(0.6, `put ${i + 2}`, isBox),
          ]),
          go(0.9, "ask", busy),
          rest(1.2, busy),
        ]),
        { ...rest(7, where), ask: "guess" as const },
        go(0.4, "answer", reply),
        rest(1.2, reply),
        go(2.1, "put busy", same),
        rest(0.7, same),
        go(2.2, "put flights", others),
        rest(0.2, others),
        go(0.6, "read once", once),
        rest(1.6, once),
      ],
    },
    {
      id: "join",
      title: "Join box by box",
      controls: [],
      beats: [
        go(0.6, "lines, ready", lines),
        go(1.6, "lines", lines),
        rest(0.2, lines),
        go(0.6, "no line leaves", none),
        rest(1.9, none),
        go(0.9, "memory 0", alone),
        go(0.7, "join 0", alone),
        go(0.7, "memory 1", alone),
        rest(1.85, shares),
        go(1.6, "join 1", compare),
        rest(0.3, compare),
        go(0.6, "memory 2", lastBox),
        go(0.9, "join 2", lastBox),
        go(0.6, "read twice", lastBox),
        rest(0.9, lastBox),
        go(0.5, "fits", still),
        rest(2.1, still),
        go(0.6, "price", price),
        rest(2.2, price),
        go(0.5, "hash", hash),
        rest(1.8, hash),
      ],
    },
    {
      id: "break",
      title: "When it breaks",
      controls: [],
      beats: [
        go(0.9, "back", dealt),
        go(2, "dealt", dealt),
        go(0.6, "leaving", leave),
        rest(1.4, leave),
        rest(2, lost),
        go(1.2, "not equal", larger),
        rest(1.2, larger),
        go(1.1, "larger", each),
        rest(1, each),
        rest(2, equalOnly),
      ],
    },
    {
      id: "busy",
      title: "One busy id",
      controls: [],
      beats: [
        go(1, "machines", machines),
        rest(1.2, machines),
        go(0.6, "busy", waits),
        rest(1.5, waits),
        go(0.8, "piece", piece),
        rest(1.15, piece),
        go(1.9, "other rule", another),
        rest(0.5, another),
        go(0.5, "never", never),
        rest(2.2, never),
        go(1.7, "copies", copy),
        rest(1.8, copy),
      ],
    },
    {
      id: "totals",
      title: "Add up first",
      controls: [],
      beats: [
        go(1.4, "spread", count),
        rest(0.8, count),
        rest(2.15, anywhere),
        go(1, "own totals", own),
        rest(1.2, own),
        go(0.05, "own totals, alone", meet),
        go(1.05, "total 1", meet),
        go(0.9, "total 2", meet),
        go(0.45, "sum 2", meet),
        go(0.9, "total 3", meet),
        go(0.45, "sum 3", meet),
        go(1.8, "first totals", most),
        go(0.8, "later totals", most),
        go(0.5, "all totals", most),
        rest(2.3, million),
      ],
    },
    {
      id: "try",
      title: "Choose the rules",
      controls: ["pilotRule", "flightRule"],
      beats: [
        ...closed([
          go(1.3, "two rules", two),
          rest(1.4, two),
          go(1.3, "one rule", one),
          rest(1.4, one),
          go(0.05, "try", choose),
        ]),
        rest(3.3, result),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
