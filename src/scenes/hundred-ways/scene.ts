import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import {
  KEY_CHOICES,
  model,
  OWN,
  SIGN_CHOICES,
  shotOf,
  type WaysModel,
  type WaysParams,
} from "./math";
import { TENTHS } from "./math/film";
import { Overlay } from "./overlay";

type WaysBeat = Beat<WaysParams, WaysModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: WaysBeat["caption"]): WaysBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: WaysBeat["caption"]): WaysBeat => ({ duration, caption });

const find = (m: WaysModel): string => `Find one key in ${m.keys}.`;
const sign = "They are sorted. A sign cuts them.";
const left = "Is our key smaller? Then go left.";
const half = "One question halves the keys.";
const page = "First try: one sign on a page.";
const row = "Each row is one page.";
const again = "Each page halves the rest.";
const zoom = "We zoom in, and go on.";
const until = "Until only one key is left.";
const twenty = (m: WaysModel): string => `${m.each.pages} pages from the disk: ${m.each.time}.`;

const room = (m: WaysModel): string => `Next try: ${m.signs} signs on a page.`;
const part = (m: WaysModel): string => `So a page leaves 1 part in ${m.parts}.`;
const ask = "How many pages now?";
const merge = "The same questions, fewer pages.";
const three = (m: WaysModel): string =>
  m.guess === null
    ? `We need ${m.few.pages} pages: ${m.few.time}.`
    : `You said ${m.guess}. It is ${m.few.pages}: ${m.few.time}.`;

const still = (m: WaysModel): string => `There are still ${m.questions} questions.`;
const seven = (m: WaysModel): string => `Now ${m.on} of them are on page 1.`;
const cheap = "But only a new page is slow.";
const fold = "So draw each page as one strip.";
const keys = (m: WaysModel): string => `The last page has ${m.left[2]} keys.`;
const first = (m: WaysModel): string => `Page 1 leaves ${m.left[1]} keys.`;
const second = (m: WaysModel): string => `Page 2 leaves ${m.left[2]}.`;
const third = "And page 3 has the key.";

const full = (m: WaysModel): string =>
  `Full: ${m.parts} \u00d7 ${m.parts} \u00d7 ${m.left[2]} = ${m.keys}.`;
const million = "A million keys need a new top.";
const two = "The new page on top has 2 parts.";
const four = (m: WaysModel): string => `Now we read ${m.many.pages} pages: ${m.many.time}.`;
const most = (m: WaysModel): string => `Fill all pages: ${m.many.most} million keys.`;
const times = (m: WaysModel): string =>
  `${m.many.times} times the keys, again ${m.many.pages} pages.`;

const counts = "On top is 1 page. Below are 100.";
const upper = (m: WaysModel): string =>
  `These ${m.upper.levels} levels are ${m.upper.percent}% of all pages.`;
const starts = "Each search starts with them.";
const memory = "So they are usually in memory.";
const one = "Only 1 page is from the disk.";
const end = (m: WaysModel): string => `${m.many.most} million keys, and 1 slow page.`;

const explore = (m: WaysModel): string => {
  if (m.sameTree) {
    return m.sameKey ? "Can 3 pages be enough?" : `Another key, again ${m.own.pages} pages.`;
  }
  return `Room for ${m.own.signs} signs: ${m.own.pages} pages.`;
};

/** Why a B+-tree finds one key in a million with a few pages. */
export const scene = defineScene<WaysParams, WaysModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: "How many pages?", min: 1, max: 20 },
    },
    signs: {
      initial: OWN.signs,
      snap: true,
      control: {
        kind: "choice",
        label: "Signs on a page",
        options: SIGN_CHOICES.map((signs) => `${signs}`),
      },
    },
    keys: {
      initial: OWN.keys,
      snap: true,
      control: { kind: "choice", label: "Keys", options: KEY_CHOICES.map(({ name }) => name) },
    },
    tenth: {
      initial: OWN.tenth,
      snap: true,
      control: { kind: "direct", min: 0, max: TENTHS - 1 },
    },
  },
  steps: [
    {
      id: "half",
      title: "One sign on a page",
      controls: [],
      beats: [
        rest(2.4, find),
        go(0.8, "sign", sign),
        rest(1.6, sign),
        go(0.6, "half", left),
        rest(1.8, left),
        rest(2, half),
        go(1.2, "page", page),
        rest(1.2, page),
        go(2, "four", row),
        go(1.6, "one", again),
        rest(0.4, again),
        go(2.8, "two", zoom),
        go(2.4, "all", until),
        rest(0.4, until),
        go(0.6, "time", twenty),
        rest(2.4, twenty),
      ],
    },
    {
      id: "many",
      title: "Many signs on a page",
      controls: ["guess"],
      beats: [
        { ...rest(2.2, room), controls: [] },
        { ...rest(2.4, part), controls: [] },
        { ...rest(8, ask), ask: "guess" },
        go(2, "merged", merge),
        rest(0.8, merge),
        rest(2.6, three),
      ],
    },
    {
      id: "same",
      title: "The same questions",
      controls: [],
      beats: [
        go(0.6, "numbers", still),
        rest(1.8, still),
        rest(2.4, seven),
        rest(2.2, cheap),
        go(2, "folded", fold),
        rest(1, fold),
        rest(2, keys),
        go(0.6, "first", first),
        rest(1.6, first),
        go(0.6, "middle", second),
        rest(1.4, second),
        go(0.6, "last", third),
        rest(1.6, third),
      ],
    },
    {
      id: "million",
      title: "More and more keys",
      controls: [],
      beats: [
        go(0.6, "full", full),
        rest(2.8, full),
        go(2, "million", million),
        rest(0.6, million),
        rest(2.4, two),
        rest(2.4, four),
        go(2.2, "most", most),
        rest(0.8, most),
        rest(2.8, times),
      ],
    },
    {
      id: "top",
      title: "The pages on top",
      controls: [],
      beats: [
        go(0.8, "counts", counts),
        rest(2.2, counts),
        go(0.6, "upper", upper),
        rest(2.4, upper),
        rest(2, starts),
        rest(2.2, memory),
        go(0.6, "memory", one),
        rest(1.8, one),
        go(0.6, "data", end),
        rest(2.6, end),
      ],
    },
    {
      id: "try",
      title: "Change the page yourself",
      controls: ["signs", "keys", "tenth"],
      // The picture of the person is there at the stop of this step.
      beats: [go(0.25, "try", explore), rest(5.35, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
