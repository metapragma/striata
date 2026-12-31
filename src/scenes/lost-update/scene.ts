import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type StockModel, type StockParams } from "./math";
import { ANSWERS, CHECKS } from "./math/draw";
import { type Question, shotOf } from "./math/film";
import { STARTS } from "./math/stock";
import { Overlay } from "./overlay";

type StockBeat = Beat<StockParams, StockModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: StockBeat["caption"]): StockBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: StockBeat["caption"]): StockBeat => ({
  duration,
  caption,
});
/** The time to answer a question. */
const ask = (question: Question, caption: string): StockBeat => ({
  ...rest(12, caption),
  ask: question,
});
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly StockBeat[]): readonly StockBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

/** The first word of a reply to an answer. */
const verdict = (said: string | null, right: number): string =>
  said === null ? "" : said === `${right}` ? "Right, " : "No, ";

const shirts = ({ first }: StockModel): string => `The shop has ${first} shirts.`;
const adaReads = ({ first }: StockModel): string => `To sell one, Ada reads the ${first}.`;
const benReads = "To sell two, Ben reads it too.";
const adaWrites = ({ ada }: StockModel): string => `Ada writes the new number, ${ada}.`;
const writes = "Which number does Ben write?";
const benWrites = ({ said, lost, first }: StockModel): string =>
  `${verdict(said.writes, lost)}${lost}: Ben had read the ${first}.`;
const wrong = ({ sold, lost }: StockModel): string =>
  `${sold} are sold, but the stock says ${lost}.`;

const oldCopy = ({ lost }: StockModel): string => `Ben made the ${lost} from an old copy.`;
const later = "Let Ben read after Ada writes.";
const reads = ({ ada, later: end }: StockModel): string =>
  `Ben reads the ${ada} and writes ${end}.`;
const right = ({ sold, real }: StockModel): string =>
  `${sold} are sold, and the stock says ${real}.`;
const chain = "Each number uses the one before.";

const tomorrow = ({ first }: StockModel): string => `Next day, the stock is ${first} again.`;
const five = ({ empty }: StockModel): string => `Each sells 5, so ${empty} must be left.`;
const high = "How high can the stock end?";
const worst = ({ said, worst: most }: StockModel): string =>
  `${verdict(said.high, most)}${most} is the highest. Look how.`;
const slow = ({ first }: StockModel): string => `Ada read ${first}. Now Ben sells four.`;
const late = ({ ada }: StockModel): string => `Ada writes ${ada}. Four changes are lost.`;
const benSlow = ({ ada }: StockModel): string => `Ben reads this ${ada}, and is slow.`;
const four = "Ada sells four more.";
const benLate = ({ worst: most }: StockModel): string => `Ben writes ${most}. Four more are lost.`;
const all = ({ first, worst: most }: StockModel): string =>
  `All ${first} are sold. The stock says ${most}.`;

const checked = "The first day again, with a check.";
const asks = "Each write first checks its copy.";
const yes = ({ first, ada }: StockModel): string => `${first} is the newest: Ada writes ${ada}.`;
const no = ({ ada }: StockModel): string => `${ada} is newer. Ben's write is refused.`;
const again = "What must Ben write now?";
const anew = ({ said, real, ada }: StockModel): string =>
  `${verdict(said.again, real)}${real}, from a new read of the ${ada}.`;

const explore = ({ own }: StockModel): string => {
  if (!own.touched) {
    return "Choose when Ben reads the stock.";
  }
  if (own.refused !== null) {
    return `${own.refused} reads again. ${own.end} at the end.`;
  }
  return own.lost === null
    ? `${own.end} at the end. ${own.checked ? "Nothing is refused." : "No change is lost."}`
    : `${own.end} at the end. ${own.lost}'s change is lost.`;
};

const answers = (question: Question, label: string) => ({
  initial: 0,
  snap: true,
  control: {
    kind: "answer" as const,
    label,
    min: 1,
    max: ANSWERS[question].length,
    options: [...ANSWERS[question]],
  },
});

/**
 * Why a change can disappear, and what stops it. The stock is a row of numbers over time.
 * A person reads a number, works, and writes a new one made from it. A number from which
 * nobody made the last number is quiet: its change is lost.
 */
export const scene = defineScene<StockParams, StockModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    writes: answers("writes", writes),
    high: answers("high", high),
    again: answers("again", again),
    start: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: STARTS.length } },
    check: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: CHECKS.length } },
  },
  steps: [
    {
      id: "two",
      title: "Two people sell",
      controls: ["writes"],
      beats: [
        ...quiet([
          rest(2.2, shirts),
          go(1.4, "Ada reads", adaReads),
          rest(1.4, adaReads),
          go(1.4, "Ben reads", benReads),
          rest(1.2, benReads),
          go(1.4, "Ada writes", adaWrites),
          rest(1, adaWrites),
          go(0.5, "ask writes", writes),
        ]),
        ask("writes", writes),
        go(1.4, "Ben writes", benWrites),
        rest(1.8, benWrites),
        go(0.6, "lost", wrong),
        rest(2.8, wrong),
      ],
    },
    {
      id: "copy",
      title: "An old copy",
      controls: [],
      beats: [
        go(0.6, "old copy", oldCopy),
        rest(2, oldCopy),
        go(2.8, "later", later),
        rest(0.6, later),
        rest(2.3, reads),
        go(0.6, "right", right),
        rest(1.6, right),
        rest(2.4, chain),
      ],
    },
    {
      id: "ten",
      title: "Five sales each",
      controls: ["high"],
      beats: [
        ...quiet([
          go(1.1, "evening", tomorrow),
          go(0.8, "ten", tomorrow),
          rest(0.8, tomorrow),
          rest(2.6, five),
          go(0.5, "ask high", high),
        ]),
        ask("high", high),
        go(1, "Ada is slow", worst),
        rest(1, worst),
        go(2.8, "Ben sells four", slow),
        rest(0.6, slow),
        go(0.9, "Ada is late", late),
        rest(2, late),
        go(0.8, "Ben is slow", benSlow),
        rest(1.5, benSlow),
        go(2.8, "Ada sells four", four),
        rest(0.4, four),
        go(0.9, "Ben is late", benLate),
        rest(1.8, benLate),
        rest(2.4, all),
      ],
    },
    {
      id: "check",
      title: "A check in each write",
      controls: ["again"],
      beats: [
        ...quiet([
          go(1.1, "ten, empty", checked),
          go(0.8, "check", checked),
          rest(0.4, checked),
          go(1.6, "both read", asks),
          rest(0.8, asks),
          go(1.2, "Ada can write", yes),
          rest(1.2, yes),
          go(1.2, "refused", no),
          go(0.5, "one step", no),
          rest(2.2, no),
          go(0.5, "ask again", again),
        ]),
        ask("again", again),
        go(2, "new try", anew),
        rest(1.2, anew),
        go(0.6, "right again", right),
        rest(2.6, right),
      ],
    },
    {
      id: "try",
      title: "You choose when Ben reads",
      controls: ["start", "check"],
      beats: [
        ...quiet([
          go(1, "last day", explore),
          go(0.05, "last day, empty", explore),
          go(1.4, "try", explore),
        ]),
        rest(6, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
