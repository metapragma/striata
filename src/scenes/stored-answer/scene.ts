import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, type FeedModel, type FeedParams, model, START, shotOf } from "./math";
import { EACH, LINES } from "./math/feed";
import { TOTALS } from "./math/film";
import { Overlay } from "./overlay";

type FeedBeat = Beat<FeedParams, FeedModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: FeedBeat["caption"]): FeedBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: FeedBeat["caption"]): FeedBeat => ({ duration, caption });
/** The controls of a step come with its question. */
const before = (...beats: readonly FeedBeat[]): readonly FeedBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const start = "Three people write, and three read.";
const read = "Dee opens the feed: three trips.";

const store = "Now each reader keeps a copy.";
const again = "The next read needs no trip.";

const fresh = "But then Bo writes post 5.";
const pushed = "Now the write pays: three trips.";

const day = `One day without copies: ${TOTALS.day[0]} trips.`;
const push = `With ${LINES.length} copies: ${TOTALS.push[0]} trips.`;

const ask = "Should Fay keep Cy’s posts?";
const said = ({ says }: FeedModel): string =>
  `${says === null ? "The" : ANSWERS[says - 1] === "no" ? "Right: the" : "No: the"} copy takes 6 trips, not 1.`;

const explore = ({ untouched, trips, stored, isBest }: FeedModel): string => {
  if (untouched) {
    return `Can you get below ${trips} trips?`;
  }
  if (isBest) {
    return `${trips} trips: no choice has fewer.`;
  }
  return `${trips} trips, with ${stored} ${stored === 1 ? "copy" : "copies"}.`;
};

/** A stored result makes a read short, and each write must then carry its change to each copy. */
export const scene = defineScene<FeedParams, FeedModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label:
          "Cy posts 6 times a day, and Fay reads one time. Should Fay keep a copy of Cy’s posts?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    copies: {
      initial: START,
      snap: true,
      control: { kind: "direct", min: 0, max: EACH },
    },
  },
  steps: [
    {
      id: "read",
      title: "A read fetches the posts",
      controls: [],
      beats: [rest(3.6, start), go(2.4, "read", read), rest(3.6, read)],
    },
    {
      id: "store",
      title: "Store the result",
      controls: [],
      beats: [go(2.2, "store", store), rest(3, store), go(1, "again", again), rest(3.4, again)],
    },
    {
      id: "write",
      title: "A new post",
      controls: [],
      beats: [go(1.2, "new", fresh), rest(3.4, fresh), go(2.4, "pushed", pushed), rest(4, pushed)],
    },
    {
      id: "day",
      title: "The trips of one day",
      controls: [],
      beats: [go(2.4, "day", day), rest(4.6, day), go(2.4, "push", push), rest(4.4, push)],
    },
    {
      id: "one",
      title: "One copy",
      controls: ["says"],
      beats: [
        ...before(go(1.4, "ask", ask), rest(1, ask)),
        { ...rest(9, ask), ask: "says" },
        go(2, "said", said),
        rest(4, said),
      ],
    },
    {
      id: "try",
      title: "Your copies",
      controls: ["copies"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [
        ...before(go(1.4, "back", explore), rest(0.8, explore), go(0.6, "try", explore)),
        rest(4.8, explore),
      ],
    },
  ],
  model,
  Overlay,
});
