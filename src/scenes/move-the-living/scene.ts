import { count } from "../../math/disk/bill";
import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ALL_OLD, ANSWERS, type MovesModel, type MovesParams, model, RIGHT } from "./math";
import { shotOf } from "./math/film";
import { CHOICES } from "./math/ssd";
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

/** A click on a word sets the old words of its block. */
const oldWords = {
  initial: 0,
  snap: true,
  control: { kind: "direct", min: 0, max: ALL_OLD },
} as const;

const full = "This SSD is almost full.";
const old = "Three of its words are old.";
const empty = "Only block 4 is empty.";

const twoNew = "Two new words need pages.";
const twoCount = "Empty block 1? Two words count.";
const copied = "So first copy them to block 4.";
const emptied = "Now empty block 1.";
const newWords = "In block 4, two pages are left.";
const price = "So each new word costs 2 writes.";

const three = "In block 3, three words count.";
const ask = "Empty block 3: how many writes?";
const reply = ({ guess }: MovesModel): string => {
  const start =
    guess === null ? "4 writes" : guess === RIGHT ? "Yes, 4 writes" : `Not ${guess}, but 4`;
  return `${start}: 3 copies and pin.`;
};
const doubles = "If 3 count, not 2, it costs double.";

const twelve = "What do 12 new words cost?";
const row48 = "If 3 of 4 count: 48 pages.";
const row24 = "If 2 of 4 count: 24 pages.";
const row16 = "If 1 of 4 counts: 16 pages.";
const row12 = "If none counts: 12 pages.";
const saves = "Each next old word saves less.";
const name = "48 for 12: write amplification 4.";
const part = "If a part u counts: 1 / (1 − u).";

const waited = "Block 2 waited: only cap counts.";
const cheaper = "So waiting makes it cheaper.";
const never = "But if these words never change?";
const turns = "So an SSD must move them, too.";

const explore = ({ bill }: MovesModel): string => {
  if (bill === null) {
    return "Which block would you empty?";
  }
  const { copies, fresh } = bill;
  if (copies === 0) {
    return `No copy, so ${fresh} new words.`;
  }
  const start = copies === 1 ? "1 copy" : `${copies} copies`;
  return fresh === 0
    ? `${start}: no page for a new word.`
    : `${start}, so ${count(fresh, "new word")}.`;
};

/**
 * An SSD empties two blocks for new words. The new block shows the price itself: some of its pages are
 * copies, and only the others are free. Then one row for each case shows how fast this price grows.
 */
export const scene = defineScene<MovesParams, MovesModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "How many pages, if it empties block 3 for pin?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    chosen: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: CHOICES.length },
    },
    old1: oldWords,
    old2: oldWords,
    old4: oldWords,
  },
  steps: [
    {
      id: "full",
      title: "An SSD that is almost full",
      controls: [],
      beats: [
        rest(4.4, full),
        go(0.8, "old", old),
        rest(3.8, old),
        go(0.7, "one empty", empty),
        rest(3.2, empty),
      ],
    },
    {
      id: "room",
      title: "Make room",
      controls: [],
      beats: [
        go(0.8, "two new", twoNew),
        rest(3.8, twoNew),
        go(0.7, "count", twoCount),
        rest(2.8, twoCount),
        go(3, "copied", copied),
        rest(0.8, copied),
        go(1, "emptied", emptied),
        rest(1, emptied),
        go(2.2, "new words", newWords),
        rest(2.4, newWords),
        go(0.7, "price", price),
        rest(3.6, price),
      ],
    },
    {
      id: "three",
      title: "Three words count",
      controls: ["says"],
      beats: [
        { ...go(0.8, "three", three), controls: [] },
        { ...rest(3.4, three), controls: [] },
        { ...go(0.8, "ask", ask), controls: [] },
        { ...rest(1.4, ask), controls: [] },
        { ...rest(10, ask), ask: "says" },
        go(5.6, "moved", reply),
        go(0.6, "four", reply),
        rest(1.8, reply),
        go(0.6, "doubles", doubles),
        rest(3.8, doubles),
      ],
    },
    {
      id: "twelve",
      title: "Twelve new words",
      controls: [],
      beats: [
        go(1.6, "twelve", twelve),
        rest(1.6, twelve),
        go(2.6, "48", row48),
        rest(1.6, row48),
        go(1.4, "24", row24),
        rest(1.2, row24),
        go(1.2, "16", row16),
        rest(1, row16),
        go(1.2, "12", row12),
        rest(1, row12),
        go(0.7, "saves", saves),
        rest(3, saves),
        go(0.6, "name", name),
        rest(3.4, name),
        go(0.6, "part", part),
        rest(3.6, part),
      ],
    },
    {
      id: "waits",
      title: "When waiting helps",
      controls: [],
      beats: [
        go(1.6, "waited", waited),
        rest(3, waited),
        go(0.6, "cheaper", cheaper),
        rest(3.4, cheaper),
        go(0.6, "never", never),
        rest(3.4, never),
        go(0.6, "turns", turns),
        rest(3.4, turns),
      ],
    },
    {
      id: "try",
      title: "Choose the block yourself",
      controls: ["chosen", "old1", "old2", "old4"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [{ ...go(0.8, "own", explore), controls: [] }, rest(5, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
