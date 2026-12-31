import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type IndexModel, type IndexParams, LIMITS, model, ORDERS, OWN, shotOf } from "./math";
import { readsOf } from "./math/film";
import { COUNT } from "./math/table";
import { Overlay } from "./overlay";

type IndexBeat = Beat<IndexParams, IndexModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: IndexBeat["caption"]): IndexBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: IndexBeat["caption"]): IndexBeat => ({
  duration,
  caption,
});
/** The question reads its six rows, one after the other. */
const reads = (each: number, what: string, caption: IndexBeat["caption"]): readonly IndexBeat[] =>
  readsOf(what).map((shot) => go(each, shot, caption));

const file = (m: IndexModel): string => `A file has 12 rows in ${m.blocks} blocks.`;
const ids = "This index has the ids in order.";
const clustering = "Clustering: the file has its order.";
const four = "We want the ids 4 to 9.";
const keeps = "The memory keeps block 2.";
const next = "Now it keeps block 3.";
const two = (m: IndexModel): string => `So the ids need only ${m.id} blocks.`;

const names = "This one has the names in order.";
const secondary = "Secondary: it has another order.";
const wants = "We want the names Bo to Gus.";
const memory = "The memory keeps one block.";
const ask = "How many blocks for the names?";
const turns = "The block changes each time.";
const six = (m: IndexModel): string =>
  m.guess === null
    ? `It reads ${m.name} blocks.`
    : `You said ${m.guess}. It reads ${m.name} blocks.`;
const only = (m: IndexModel): string => `The whole file has only ${m.blocks}.`;

const again = "Block 1 comes two times.";
const all = "So do blocks 3 and 4.";
const same = (m: IndexModel): string => `Six ids needed only ${m.id} blocks.`;

const better = "Can we read the names better?";
const places = "First, take the block numbers.";
const list = (m: IndexModel): string => `Sort them: ${m.places.join(", ")}.`;
const melt = "Now equal blocks are together.";
const three = (m: IndexModel): string => `So it reads ${m.sorted} blocks.`;
const rows = "The same rows, in another order.";

const million = (m: IndexModel): string => `A large file takes ${m.whole} to read.`;
const one = (m: IndexModel): string => `One name by the index: ${m.one}.`;
const askLimit = "How many names are too many?";
const limit = (m: IndexModel): string =>
  m.limitGuess === null
    ? `At ${m.limit} names, both take ${m.whole}.`
    : `You said ${m.limitGuess}. It is ${m.limit}.`;
const more = "Now take more and more names.";
const part = (m: IndexModel): string => `And for ${m.part} names, so 1%?`;
const percent = (m: IndexModel): string => `The index takes ${m.percent}.`;
const less = "And with sorted places?";
const helps = (m: IndexModel): string => `As good as the whole file: ${m.less}.`;
const so = "A database compares these ways.";

const turn = "Can we sort the file by name?";
const look = "Look at the names again.";
const now = (m: IndexModel): string => `Now it reads ${m.turned.name} blocks, not ${m.name}.`;
const but = "But look at the ids.";
const back = (m: IndexModel): string => `It reads ${m.turned.id} blocks, not ${m.id}.`;
const order = "A file has only one order.";

const explore = (m: IndexModel): string => {
  if (m.untouched) {
    return `Click. Can ${m.own.blocks} blocks become ${COUNT}?`;
  }
  const blocks = m.own.blocks === 1 ? "1 block" : `${m.own.blocks} blocks`;
  if (m.backwards && m.own.rows > 1) {
    return `Backwards works too: ${blocks}.`;
  }
  return m.own.rows === 1
    ? `1 row: it reads ${blocks}.`
    : `${m.own.rows} rows: it reads ${blocks}.`;
};

/** The person asks an index for some rows, with a click in the picture. */
const direct = (initial: number, min: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min, max } }) as const;

/**
 * When an index is slower than the whole table. The small file counts blocks, and the large
 * table counts the time.
 */
export const scene = defineScene<IndexParams, IndexModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: "How many blocks?", min: 1, max: COUNT },
    },
    limit: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "From about how many of the 1,000,000 names on?",
        min: 1,
        max: LIMITS.length,
        options: LIMITS,
      },
    },
    side: direct(OWN.side, 0, 1),
    from: direct(OWN.from, 1, COUNT),
    to: direct(OWN.to, 1, COUNT),
    order: {
      initial: OWN.order,
      snap: true,
      control: {
        kind: "choice",
        label: "Order of the file",
        options: ORDERS,
      },
    },
    sorted: {
      initial: OWN.sorted,
      snap: true,
      control: {
        kind: "choice",
        label: "Read",
        options: ["as the index says", "sorted places first"],
      },
    },
  },
  steps: [
    {
      id: "side",
      title: "The same order",
      controls: [],
      beats: [
        rest(2.2, file),
        go(1, "ids", ids),
        rest(1.4, ids),
        rest(2.4, clustering),
        go(0.6, "4 to 9", four),
        rest(1.4, four),
        ...reads(0.8, "id", keeps).slice(0, 3),
        ...reads(0.8, "id", next).slice(3),
        go(0.6, "2", two),
        rest(2, two),
      ],
    },
    {
      id: "cross",
      title: "Another order",
      controls: ["guess"],
      beats: [
        { ...go(1, "names", names), controls: [] },
        { ...rest(1.4, names), controls: [] },
        { ...rest(2.4, secondary), controls: [] },
        { ...go(0.6, "Bo to Gus", wants), controls: [] },
        { ...rest(1.6, wants), controls: [] },
        { ...rest(2.4, memory), controls: [] },
        { ...rest(8, ask), ask: "guess" },
        ...reads(1, "name", turns),
        go(0.6, "6", six),
        rest(2, six),
        go(0.6, "4", only),
        rest(2, only),
      ],
    },
    {
      id: "again",
      title: "The same block again",
      controls: [],
      beats: [
        go(0.8, "again", again),
        rest(2.2, again),
        go(0.6, "all", all),
        rest(1.4, all),
        go(0.6, "six ids", all),
        rest(2.2, same),
      ],
    },
    {
      id: "list",
      title: "Sort the places first",
      controls: [],
      beats: [
        go(0.25, "names away", better),
        go(0.5, "names again", better),
        rest(1.25, better),
        go(0.8, "places", places),
        rest(1.8, places),
        go(1.6, "list", list),
        rest(1, list),
        ...reads(0.6, "sorted", melt),
        go(0.6, "3", three),
        rest(1.6, three),
        rest(2.6, rows),
      ],
    },
    {
      id: "large",
      title: "A million rows",
      controls: ["limit"],
      beats: [
        { ...go(1.4, "million", million), controls: [] },
        { ...rest(2.8, million), controls: [] },
        { ...go(0.8, "one", one), controls: [] },
        { ...rest(2, one), controls: [] },
        { ...rest(8, askLimit), ask: "limit" },
        go(2, "limit", more),
        rest(2.2, limit),
        go(2, "percent", part),
        rest(2, percent),
        go(0.8, "less", less),
        rest(1, less),
        rest(2.8, helps),
        rest(2.4, so),
      ],
    },
    {
      id: "turn",
      title: "Sort the file by name",
      controls: [],
      beats: [
        go(1.2, "back", turn),
        rest(0.6, turn),
        go(1.8, "turned", turn),
        go(1.6, "turned names", look),
        go(0.4, "3, not 6", look),
        rest(2.1, now),
        go(0.6, "turned ids", but),
        go(1.6, "all ids", but),
        go(0.4, "6, not 2", back),
        rest(1.6, back),
        rest(2, order),
      ],
    },
    {
      id: "try",
      title: "Ask an index yourself",
      controls: ["side", "from", "to", "order", "sorted"],
      // The picture of the person is there at the stop of this step.
      beats: [go(0.25, "try", explore), rest(5.35, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
