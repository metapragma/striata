import { count } from "../../math/disk/bill";
import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type BufferModel, type BufferParams, model, OWN, shotOf } from "./math";
import { BLOCKS, RULES, USES } from "./math/buffer";
import { Overlay } from "./overlay";

type BufferBeat = Beat<BufferParams, BufferModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: BufferBeat["caption"]): BufferBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: BufferBeat["caption"]): BufferBeat => ({
  duration,
  caption,
});

const loop = "A loop uses 6 blocks, 3 times.";
const disk = "Block 1 comes from the disk.";
const more = "It stays, and four more come.";
const full = "5 places: the memory is full.";

const who = "Block 6 needs a place. Who goes?";
const lru = "LRU: the one used longest ago.";
const goes = "So block 1 goes.";
const ask = "18 uses: how many read the disk?";
const on = "LRU goes on, use after use.";
const said = (m: BufferModel): string =>
  m.guess === null
    ? `All ${m.lru} uses read the disk.`
    : m.guess === m.lru
      ? `Yes, all ${m.lru} uses read the disk.`
      : `You said ${m.guess}. It is ${m.lru}.`;
const nothing = "As if there were no memory at all.";

const look = "Look again at use 6.";
const ago = "Block 1 was used 5 steps ago.";
const comes = "And it comes again in 1 step.";
const always = "5 + 1 = 6: one round of the loop.";
const most = "Used longest ago, needed next.";

const help = "Do more places help?";
const places = ({ now }: BufferModel): string =>
  `${count(now.places, "place")}: ${count(now.reads, "read")}.`;
const fits = "With LRU, all 6 blocks must fit.";

const back = "Back to 5 places, and to use 6.";
const needed = "Block 5 waits longest. Let it go.";
const last = "It was used just now: rule MRU.";
const stay = "So most blocks can stay.";
const mru = (m: BufferModel): string => `${count(m.mru, "read")}, and not ${m.lru}.`;

const another = "Now another list of uses.";
const favourites = "Blocks 1 and 4 are favourites.";
const works = "Now MRU works on this list.";
const out = "MRU throws out block 1.";
const later = "And then block 4 goes too.";
const eight = (m: BufferModel): string => `So here MRU has ${count(m.loses, "read")}.`;
const again = "And LRU on this list?";
const keeps = (m: BufferModel): string => `LRU keeps them: ${count(m.keeps, "read")}.`;
const neither = "Neither is good for all lists.";
const best = "The best rule knows the future.";
const guess = "Without a plan, a rule must guess.";

const explore = ({ own, untouched }: BufferModel): string => {
  if (untouched) {
    return "Fewer places: LRU, MRU or FIFO?";
  }
  const reads = count(own.reads, "read");
  if (own.rule === "best") {
    return `The best rule: ${reads}.`;
  }
  return own.reads === own.best
    ? `${own.rule}: ${reads}. No rule has fewer.`
    : `${own.rule}: ${reads}. The best rule: ${own.best}.`;
};

/** Why LRU has no hit in a loop that is a little too large, and what helps. */
export const scene = defineScene<BufferParams, BufferModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: "How many reads?", min: BLOCKS.length, max: USES },
    },
    list: {
      initial: OWN.list,
      snap: true,
      control: {
        kind: "choice",
        label: "Uses",
        options: ["one loop", "two favourites", "two programs"],
      },
    },
    rule: {
      initial: OWN.rule,
      snap: true,
      control: { kind: "choice", label: "Rule", options: RULES },
    },
    places: {
      initial: OWN.places,
      snap: true,
      control: { kind: "direct", min: 1, max: BLOCKS.length },
    },
  },
  steps: [
    {
      id: "loop",
      title: "The same six blocks",
      controls: [],
      beats: [
        rest(3, loop),
        go(1, "first", disk),
        rest(1.8, disk),
        go(2.4, "five", more),
        rest(1.4, more),
        go(0.4, "full", full),
        rest(2.4, full),
      ],
    },
    {
      id: "goes",
      title: "Who must go?",
      controls: ["guess"],
      beats: [
        { ...go(0.25, "sixth", who), controls: [] },
        { ...rest(2.4, who), controls: [] },
        { ...go(0.6, "oldest", lru), controls: [] },
        { ...rest(2, lru), controls: [] },
        { ...go(1, "gone", goes), controls: [] },
        { ...rest(1.4, goes), controls: [] },
        { ...rest(8, ask), ask: "guess" },
        go(2.4, "round", on),
        go(2.4, "all", on),
        rest(2.4, said),
        rest(2.4, nothing),
      ],
    },
    {
      id: "why",
      title: "Two directions in time",
      controls: [],
      beats: [
        go(0.25, "back", look),
        rest(1.8, look),
        go(0.6, "longest", ago),
        rest(2, ago),
        go(1, "next", comes),
        rest(2, comes),
        go(0.6, "steps", always),
        rest(2.2, always),
        rest(2.8, most),
      ],
    },
    {
      id: "places",
      title: "More places",
      controls: [],
      beats: [
        go(0.25, "1 place", help),
        rest(1.6, help),
        rest(1.4, places),
        go(1.2, "2 places", places),
        go(1.2, "3 places", places),
        go(1.2, "4 places", places),
        go(1.2, "5 places", places),
        rest(1, places),
        go(1.4, "6 places", places),
        rest(2.2, places),
        go(0.4, "whole", fits),
        rest(2.4, fits),
      ],
    },
    {
      id: "rule",
      title: "Another rule",
      controls: [],
      beats: [
        go(0.25, "again", back),
        rest(1.8, back),
        go(1, "needed", needed),
        rest(2, needed),
        go(0.4, "last used", last),
        rest(2.4, last),
        go(2.2, "mru round", stay),
        go(2.2, "mru", stay),
        go(0.4, "plan", mru),
        rest(2.4, mru),
      ],
    },
    {
      id: "favourites",
      title: "Two favourites",
      controls: [],
      beats: [
        go(0.25, "clear", another),
        rest(0.8, another),
        go(1.4, "other list", another),
        rest(0.4, another),
        go(0.4, "favourites", favourites),
        rest(2.4, favourites),
        go(2.4, "loses round", works),
        go(0.6, "first out", out),
        rest(2.2, out),
        go(1.4, "second out", later),
        rest(2.2, later),
        go(0.8, "loses", eight),
        rest(2, eight),
        go(1.6, "keeps", again),
        rest(2.8, keeps),
        go(0.4, "neither", neither),
        rest(1.8, neither),
        go(0.4, "future", best),
        rest(2.6, best),
        rest(2.4, guess),
      ],
    },
    {
      id: "try",
      title: "Choose the list and the rule",
      controls: ["list", "rule", "places"],
      // The picture of the person is there at the stop of this step, and then the controls come.
      beats: [{ ...go(0.25, "try", explore), controls: [] }, rest(5.35, explore)],
    },
  ],
  model,
  Overlay,
});
