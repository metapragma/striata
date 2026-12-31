import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type ShopModel, type ShopParams } from "./math";
import { ANSWERS, RANGE_WORDS } from "./math/draw";
import { type Question, shotOf } from "./math/film";
import { LOCKS, PRICES } from "./math/shop";
import { Overlay } from "./overlay";

type ShopBeat = Beat<ShopParams, ShopModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: ShopBeat["caption"]): ShopBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: ShopBeat["caption"]): ShopBeat => ({ duration, caption });
/** The time to answer a question. */
const ask = (question: Question, caption: string): ShopBeat => ({
  ...rest(12, caption),
  ask: question,
});
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly ShopBeat[]): readonly ShopBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const things = "Four things, each at its price.";
const which = `Which ones cost ${RANGE_WORDS}?`;
const counts = ({ story }: ShopModel): string => `Ada counts them: ${story.first}.`;
const locksBoth = "Ada locks both rows until the end.";
const change = "Can Ada's count still change?";
const newRow = ({ said }: ShopModel): string =>
  `${said.change === "Yes" ? "Right" : "Yes"}: Ben can add a new row.`;
const between = "It touches no locked row.";
const again = ({ story }: ShopModel): string => `Ada counts again: ${story.second}.`;
const came = "Ben came between the two counts.";
const noOrder = ({ story }: ShopModel): string =>
  `No order gives first ${story.first} and then ${story.second}.`;

const back = "Back to the first count.";
const reaches = "Each lock also fills the gap before.";
const mustAsk = "A new row must ask the next row.";
const waits = "The mug is locked, so Ben waits.";
const still = "Can Ada's count still change now?";
const open = ({ said, story }: ShopModel): string =>
  `${said.still === "Yes" ? "Right" : "Yes"}: ${story.open[0]} to ${story.open[1]} have no lock.`;
const costs19 = "Now the book costs 19.";
const free = "It asks the bag, and it is free.";
const getsIn = "So Ben adds it between the counts.";

const next = "Now Ada also locks the bag.";
const covered = "Now the whole range is locked.";
const nowWaits = "A book for 19 waits now.";
const same = ({ story }: ShopModel): string => `Ada counts again: still ${story.first}.`;
const costs23 = "Now the book costs 23.";
const outside = "Can Ben add it now?";
const no = ({ said }: ShopModel): string =>
  `${said.outside === "No" ? "Right" : "No"}: 23 asks the locked bag.`;
const tooMuch = "The locks are wider than the range.";
const later = "Ben goes on when Ada is done.";

const explore = ({ own }: ShopModel): string => {
  const { price, waits: isWaiting, isInRange, counts: found } = own.day;
  if (!own.touched) {
    return "Choose a price and the locks.";
  }
  if (isInRange) {
    return isWaiting
      ? `${price} waits. Ada counts ${found[1]} again.`
      : `${price} gets in, and Ada counts ${found[1]}.`;
  }
  return isWaiting ? `${price} waits, but it is outside.` : `${price} is outside. No one waits.`;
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
 * Why locks on the found rows do not keep a count. All prices are places on a line, and the range
 * of the count is a band on it. A new row comes into an empty place of the band and meets no lock.
 * If each lock reaches back to the row before, and the next row after the band has a lock too, all
 * places of the band are covered.
 */
export const scene = defineScene<ShopParams, ShopModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    change: answers("change", change),
    still: answers("still", still),
    outside: answers("outside", outside),
    price: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: PRICES.length } },
    locks: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: LOCKS.length } },
  },
  steps: [
    {
      id: "counts",
      title: "Two counts",
      controls: ["change"],
      beats: [
        ...quiet([
          go(1.2, "things", things),
          rest(1.4, things),
          go(1, "range", which),
          rest(1.6, which),
          go(1, "first count", counts),
          rest(1.4, counts),
          go(1, "locks", locksBoth),
          rest(1.8, locksBoth),
          go(0.5, "ask change", change),
        ]),
        ask("change", change),
        go(1, "book", newRow),
        rest(1.4, newRow),
        go(1, "added", between),
        rest(1.6, between),
        go(1, "second count", again),
        rest(1.4, again),
        go(0.6, "name", came),
        rest(1.8, came),
        go(0.6, "no order", noOrder),
        rest(2.4, noOrder),
      ],
    },
    {
      id: "wide",
      title: "A wider lock",
      controls: ["still"],
      beats: [
        ...quiet([
          go(1, "next day", back),
          rest(0.8, back),
          go(1.4, "wide locks", reaches),
          rest(1.6, reaches),
          go(1.4, "14 asks", mustAsk),
          rest(1.6, mustAsk),
          go(0.8, "14 waits", waits),
          rest(1.6, waits),
          go(0.6, "ask still", still),
        ]),
        ask("still", still),
        go(0.8, "open", open),
        rest(1.8, open),
        go(0.6, "14 goes", costs19),
        go(0.8, "19 comes", costs19),
        rest(0.6, costs19),
        go(1.2, "19 asks", free),
        rest(1.4, free),
        go(1, "19 added", getsIn),
        go(1, "three again", getsIn),
        rest(1.8, getsIn),
      ],
    },
    {
      id: "more",
      title: "One more lock",
      controls: ["outside"],
      beats: [
        ...quiet([
          go(1, "third day", back),
          rest(0.8, back),
          go(1.2, "one more", next),
          rest(1.4, next),
          rest(2, covered),
          go(1.4, "19 waits", nowWaits),
          rest(1, nowWaits),
          go(1, "still two", same),
          rest(1.6, same),
          go(0.6, "19 goes", costs23),
          go(0.8, "23 comes", costs23),
          rest(0.6, costs23),
          go(0.4, "ask outside", outside),
        ]),
        ask("outside", outside),
        go(1.2, "23 waits", no),
        rest(1.6, no),
        go(0.6, "too much", tooMuch),
        rest(2.4, tooMuch),
        go(0.8, "count of 23", later),
        go(0.8, "done", later),
        go(1, "later", later),
        rest(1.8, later),
      ],
    },
    {
      id: "try",
      title: "You choose the price",
      controls: ["price", "locks"],
      beats: [...quiet([go(1, "last day", explore), go(1.2, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
