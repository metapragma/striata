import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { model, PILOTS, type SplitModel, type SplitParams, shotOf } from "./math";
import { Overlay } from "./overlay";

type SplitBeat = Beat<SplitParams, SplitModel>;

/** The picture goes to a shot. Each part has its own soft start and soft end. */
const go = (duration: number, shot: string, caption: SplitBeat["caption"]): SplitBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: SplitBeat["caption"]): SplitBeat => ({
  duration,
  caption,
});

const room = (m: SplitModel): string => `A page has room for ${m.room} rows.`;
const tooMany = (m: SplitModel): string => `${m.first.name} comes, but the page is full.`;
const cut = "So cut the page in two.";
const sign = "A sign says which way to go.";
const fits = "If there is room, a row goes in.";
const full = "If not, cut, and put up a sign.";
const ownPage = "The signs are on a page, too.";
const again = "The same two rules for each row.";
const signsFull = "The page of signs is full, too.";
const last = (m: SplitModel): string => `${m.last.name} comes. The page for ${m.last.id} is full.`;
const cutLast = "So cut it, and put up a sign.";
const five = (m: SplitModel): string => `${m.crowd} signs, but room for only ${m.room}.`;
const which = "So cut again. Which sign goes up?";
const middle = (m: SplitModel): string =>
  m.guess === null
    ? `The middle sign goes up: ${m.middle}.`
    : m.guess === m.middle
      ? `Yes, ${m.middle}. The middle sign goes up.`
      : `Not ${m.guess}. The middle sign is ${m.middle}.`;
const moved = "The sign moves. No copy stays.";
const grows = "So a new floor comes at the top.";
const usual = "The same pages, drawn as usual.";
const name = "This is a B+-tree.";
const read = (m: SplitModel): string => `Read ${m.read} pages to find any row.`;
const explore = ({ picked, read: pages }: SplitModel): string =>
  picked === null
    ? "Click on a row to see the way to it."
    : `Pilot ${picked.id} is ${picked.name}: ${pages} pages.`;

/**
 * How a B+-tree grows: a full page is cut in two, and a sign goes one floor up.
 * The picture has no codes. A sign is a number that stands over a cut.
 */
export const scene = defineScene<SplitParams, SplitModel>({
  id: "btree-split",
  title: "B-tree: cut the full page",
  source: {
    book: "Abraham Silberschatz, Henry F Korth, S. Sudarshan, Database System Concepts (2019, 7th edition)",
    chapter: "14, section 14.3.3",
    pages: [641, 644],
  },
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: "Which sign goes up?", min: 1, max: 99 },
    },
    pick: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: PILOTS.length } },
  },
  steps: [
    {
      id: "full",
      title: "A full page",
      controls: [],
      beats: [
        rest(2.6, room),
        go(1, "50 comes", tooMany),
        rest(1.2, tooMany),
        go(0.9, "50 is in", tooMany),
        rest(0.6, tooMany),
      ],
    },
    {
      id: "cut",
      title: "Cut it, and put up a sign",
      controls: [],
      beats: [
        rest(0.6, cut),
        go(1.5, "50 cuts", cut),
        rest(0.9, cut),
        go(0.7, "place for signs", sign),
        go(1.4, "50 is done", sign),
        rest(3.6, sign),
        go(0.5, "signs have a page", ownPage),
        rest(2.6, ownPage),
      ],
    },
    {
      id: "more",
      title: "More rows come",
      controls: [],
      beats: [
        rest(0.25, fits),
        go(1, "60 comes", fits),
        rest(1, fits),
        go(0.9, "60 is in", fits),
        go(1.6, "70 is in", fits),
        go(1.6, "35 is in", fits),
        go(1.6, "80 is in", full),
        rest(0.3, full),
        go(1.1, "80 cuts", full),
        go(0.9, "80 is done", full),
        rest(0.7, full),
        go(3.6, "25 is done", again),
        go(1.4, "5 is in", again),
        go(1.4, "45 is in", again),
        go(3.2, "15 is done", again),
        rest(0.5, again),
      ],
    },
    {
      id: "signs",
      title: "The signs are full, too",
      controls: ["guess"],
      beats: [
        { ...rest(0.25, signsFull), controls: [] },
        { ...go(0.8, "signs are full", signsFull), controls: [] },
        { ...rest(1.8, signsFull), controls: [] },
        { ...go(0.9, "55 comes", last), controls: [] },
        { ...rest(1, last), controls: [] },
        { ...go(0.9, "55 is in", last), controls: [] },
        { ...rest(0.5, last), controls: [] },
        { ...go(1.1, "55 cuts", cutLast), controls: [] },
        { ...go(1.1, "55 is done", cutLast), controls: [] },
        { ...rest(2.2, five), controls: [] },
        { ...go(1, "question", which), controls: [] },
        { ...rest(6, which), ask: "guess" },
        go(0.6, "middle sign", middle),
        rest(1, middle),
        go(1.7, "cut signs", middle),
        rest(0.4, middle),
        rest(3.2, moved),
        go(0.6, "higher", grows),
        rest(3, grows),
      ],
    },
    {
      id: "tree",
      title: "The usual picture",
      controls: [],
      beats: [
        rest(0.25, usual),
        go(1.8, "book", usual),
        rest(1, usual),
        rest(1.8, name),
        go(1, "way", read),
        rest(3.4, read),
      ],
    },
    {
      id: "try",
      title: "Look for a row",
      controls: ["pick"],
      // A step stops a quarter of a second after its start. Then no row is bright, because nobody has picked one.
      beats: [go(0.25, "look", explore), rest(5.8, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
