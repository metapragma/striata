import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type LockModel, type LockParams, model } from "./math";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { Overlay } from "./overlay";

type LockBeat = Beat<LockParams, LockModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: LockBeat["caption"]): LockBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: LockBeat["caption"]): LockBeat => ({ duration, caption });

const must = "The shop and the web must agree.";
const locks = ({ adds }: LockModel): string => `Ada locks one price and adds ${adds}.`;
const lets = "Then Ada lets go, and Ben halves it.";
const enough = "Is a lock for each step enough?";
const look = ({ enough: said }: LockModel): string =>
  `${said === 0 ? "" : said === 1 ? "No. " : "Right, no. "}Look at the web.`;
const differ = ({ each }: LockModel): string => `${each.shop} in the shop, ${each.web} on the web.`;
const between = "Ben came in between Ada's locks.";

const keeps = "Now Ada keeps the first lock.";
const holds = ({ kept }: LockModel): string => `At ${kept.held.Ada}, Ada holds both locks.`;
const only = "Only then, Ada lets one go.";
const waited = "Ben waited, then does the same.";
const agree = ({ kept }: LockModel): string => `${kept.shop} and ${kept.web}. They agree.`;
const slide = "We can slide each step to its line.";
const asIf = ({ kept: { order } }: LockModel): string =>
  `As if ${order?.[0]} went first, then ${order?.[1]}.`;

const hat = "Ben also halves the price of a hat.";
const starts = "This time, Ben starts first.";
const same = "Each takes all, then lets go.";
const first = "Which order gives these prices?";
const reply = ({ first: said, hat: { order, held } }: LockModel): string =>
  said === null || said === order?.[0]
    ? `${said === null ? "" : "Right. "}${order?.[0]} has both locks at ${held.Ada}.`
    : `No. ${order?.[0]} has both locks at ${held.Ada}.`;
const later = ({ hat: { order, held } }: LockModel): string =>
  `${order?.[1]} has all three only at ${held.Ben}.`;
const last = "The last lock counts, not the start.";

const longer = "Many systems wait until the end.";
const end = "Each lets go only when done.";
const web = "What if Ben starts on the web?";
const stuck = "Now each waits for the other.";

const explore = ({ own }: LockModel): string => {
  if (!own.touched) {
    return "Must both keep the first lock?";
  }
  const [open] = own.early;
  return open === undefined
    ? `${own.shop} and ${own.web}. Both keep the rule.`
    : `If ${open} starts, ${open === "Ada" ? "Ben" : "Ada"} gets in between.`;
};

/**
 * Why a lock for each step is not enough, and what repairs it. A lock is a bar on the
 * row of a price. If a person has all locks at one moment, an upright line goes through
 * all of the bars, and each step can move along its bar to the line.
 */
export const scene = defineScene<LockParams, LockModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    enough: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: enough,
        min: 1,
        max: ANSWERS.enough.length,
        options: [...ANSWERS.enough],
      },
    },
    first: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: first,
        min: 1,
        max: ANSWERS.first.length,
        options: [...ANSWERS.first],
      },
    },
    ada: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
    ben: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
  },
  steps: [
    {
      id: "each",
      title: "A lock for each step",
      controls: ["enough"],
      beats: [
        ...[
          rest(2.2, must),
          go(1.4, "Ada shop", locks),
          rest(2.2, locks),
          go(1.4, "Ben shop", lets),
          rest(1.2, lets),
          go(0.5, "enough", enough),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, enough), ask: "enough" as const },
        go(1.3, "Ben web", look),
        rest(0.4, look),
        go(1.3, "Ada web", look),
        rest(0.4, look),
        rest(2.2, differ),
        go(0.5, "between", between),
        rest(2.4, between),
      ],
    },
    {
      id: "keep",
      title: "Keep the first lock",
      controls: [],
      beats: [
        go(1.4, "again", keeps),
        go(0.05, "again, empty", keeps),
        go(2, "keeps", keeps),
        rest(0.8, keeps),
        go(0.8, "Ada has both", holds),
        rest(1.6, holds),
        go(1.2, "lets go", only),
        rest(1, only),
        go(1.8, "Ben too", waited),
        go(0.6, "Ben has both", waited),
        rest(0.8, waited),
        go(0.6, "agree", agree),
        rest(1.6, agree),
        go(1.8, "slide", slide),
        rest(2, slide),
        go(0.6, "order", asIf),
        rest(3, asIf),
      ],
    },
    {
      id: "first",
      title: "Who comes first?",
      controls: ["first"],
      beats: [
        ...[
          go(1.4, "new day", hat),
          go(1.2, "with a hat", hat),
          rest(0.6, hat),
          go(1.2, "Ben starts", starts),
          rest(1, starts),
          go(3, "all work", same),
          rest(0.4, same),
          go(0.5, "first", first),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, first), ask: "first" as const },
        go(0.8, "line of Ada", reply),
        rest(2.2, reply),
        go(0.8, "line of Ben", later),
        rest(1.6, later),
        go(1.8, "hat slide", last),
        rest(2.2, last),
      ],
    },
    {
      id: "end",
      title: "Until the very end",
      controls: [],
      beats: [
        go(1.4, "two rows", longer),
        rest(1, longer),
        go(1.4, "to the end", end),
        go(0.5, "taken back", end),
        rest(2.6, end),
        go(1.2, "once more", web),
        go(0.05, "once more, empty", web),
        go(1, "one lock each", web),
        rest(1, web),
        go(1.6, "stuck", stuck),
        rest(2.6, stuck),
      ],
    },
    {
      id: "try",
      title: "You say who keeps it",
      controls: ["ada", "ben"],
      beats: [
        ...[
          go(1, "last day", explore),
          go(0.05, "last day, empty", explore),
          go(1.2, "try", explore),
        ].map((beat) => ({ ...beat, controls: [] })),
        rest(6, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
