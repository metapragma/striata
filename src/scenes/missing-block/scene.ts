import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, type DisksModel, type DisksParams, model, RIGHT } from "./math";
import { ALL_LOST, type DataDisk, DISKS, LATER, VALUES } from "./math/disks";
import { shotOf } from "./math/film";
import { Overlay } from "./overlay";

type DisksBeat = Beat<DisksParams, DisksModel>;
type Caption = DisksBeat["caption"];

/** The picture goes to a shot. The film has the soft start and the soft end. */
const go = (duration: number, shot: string, caption: Caption): DisksBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): DisksBeat => ({ duration, caption });

/** A click on a bit sets the price of its disk. */
const priceOf = (disk: DataDisk) =>
  ({
    initial: LATER[disk],
    snap: true,
    control: { kind: "direct", min: 0, max: VALUES - 1 },
  }) as const;

const four = "Four disks, and a price on each.";
const lost = "Disk 2 breaks. The 25 is gone.";
const enough = "Start again, with one extra disk.";

const bits = "A price is a row of bits.";
const count = "Count the 1s in each column.";
const odd = "Column 1 has three 1s: odd.";
const one = "An extra 1 makes it even.";
const even = "Column 2 is even: an extra 0.";
const others = "The same in each column.";
const allEven = "Now all six columns are even.";

const breaks = "Now disk 2 breaks.";
const ask = "Which bit was in column 1?";
const reply = ({ guess }: DisksModel): string => {
  const start = guess === null ? "A 0" : guess === RIGHT ? "Yes, a 0" : "No, a 0";
  return `${start}: the four 1s are even.`;
};
const next = "The next column is odd: a 1.";
const row = "The same rule fills the whole row.";
const back = "25 is back.";
const any = "Any row follows from the others.";
const parity = "The extra bits are called parity.";

const price = "Disk 3 gets a new price: 46.";
const twoOdd = "Two new bits: two odd columns.";
const follow = "So two extra bits change, too.";
const reads = "Nobody has to read the others.";
const turns = "Each change needs the extra disk.";

const two = "Now two disks break.";
const pair = "25 and 40 fit. All are even.";
const otherPair = "30 and 47 fit as well.";
const pairs = "64 pairs fit. Nobody can know.";
const six = "RAID 6 adds a second extra row.";

const allWork = "All five disks work again.";
const wrong = "A bit of disk 1 goes wrong.";
const error = "Column 4 is odd: an error.";
const which = "But which of the five is wrong?";
const itself = "A broken disk shows itself.";

const explore = ({ lost: gone, back: price, answers, changed }: DisksModel): string => {
  if (gone.length === 0) {
    return changed ? "The extra row follows the change." : "Break a disk, or change a bit.";
  }
  if (gone.length === 1) {
    return price === null ? "The prices give the extra row." : `The other four give ${price} back.`;
  }
  return gone.length === DISKS.length
    ? "All five are lost: nothing is left."
    : `${gone.length} are lost: ${answers.toLocaleString("en-US")} answers fit.`;
};

/**
 * One extra row makes the number of 1s in each column even. The same rule makes this row, and gives
 * back any one row that is known to be lost.
 */
export const scene = defineScene<DisksParams, DisksModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which bit was in column 1 of disk 2?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    price1: priceOf(1),
    price2: priceOf(2),
    price3: priceOf(3),
    price4: priceOf(4),
    lost: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: ALL_LOST } },
  },
  steps: [
    {
      id: "breaks",
      title: "One disk breaks",
      controls: [],
      beats: [
        rest(3, four),
        go(0.8, "lost", lost),
        rest(2.2, lost),
        go(0.8, "enough", enough),
        rest(3, enough),
      ],
    },
    {
      id: "extra",
      title: "One extra row",
      controls: [],
      beats: [
        go(1.2, "bits", bits),
        rest(2.4, bits),
        go(0.6, "count", count),
        rest(2, count),
        go(0.5, "odd", odd),
        rest(1.6, odd),
        go(0.9, "one", one),
        rest(1.6, one),
        go(1.2, "even", even),
        rest(1.4, even),
        go(3.4, "rest", others),
        go(0.3, "all even", allEven),
        rest(3.4, allEven),
      ],
    },
    {
      id: "repair",
      title: "A disk breaks again",
      controls: ["says"],
      beats: [
        { ...go(0.8, "break", breaks), controls: [] },
        { ...rest(1.6, breaks), controls: [] },
        { ...go(0.6, "ask", ask), controls: [] },
        { ...rest(1, ask), controls: [] },
        { ...rest(10, ask), ask: "says" },
        go(0.9, "zero", reply),
        rest(2.6, reply),
        go(1.2, "next", next),
        rest(0.8, next),
        go(2.8, "row", row),
        go(0.3, "back", back),
        rest(3, back),
        go(0.8, "extra breaks", any),
        go(2.6, "extra back", any),
        rest(1.4, any),
        go(0.5, "parity", parity),
        rest(3, parity),
      ],
    },
    {
      id: "change",
      title: "A new price",
      controls: [],
      beats: [
        go(1.2, "price", price),
        rest(1.6, price),
        go(0.2, "two odd", twoOdd),
        rest(2, twoOdd),
        go(1, "follow", follow),
        rest(1.8, follow),
        go(0.6, "reads", reads),
        rest(3.6, reads),
        go(0.4, "turns", turns),
        rest(3.4, turns),
      ],
    },
    {
      id: "two",
      title: "Two disks break",
      controls: [],
      beats: [
        go(0.8, "two", two),
        rest(1.4, two),
        go(0.9, "pair", pair),
        rest(2.2, pair),
        go(1, "other pair", otherPair),
        rest(2, otherPair),
        go(0.7, "unknown", pairs),
        rest(3.4, pairs),
        go(0.4, "six", six),
        rest(3.2, six),
      ],
    },
    {
      id: "wrong",
      title: "A wrong bit",
      controls: [],
      beats: [
        go(0.9, "all work", allWork),
        rest(1, allWork),
        go(0.8, "wrong", wrong),
        rest(1.8, wrong),
        go(0.5, "error", error),
        rest(2, error),
        go(0.4, "which", which),
        rest(3.4, which),
        go(0.4, "shows itself", itself),
        rest(3.2, itself),
      ],
    },
    {
      id: "try",
      title: "Break the disks yourself",
      controls: ["price1", "price2", "price3", "price4", "lost"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [{ ...go(0.8, "own", explore), controls: [] }, rest(5, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
