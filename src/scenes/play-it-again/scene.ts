import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, type PlayModel, type PlayParams } from "./math";
import { shotOf } from "./math/film";
import { OF_PEOPLE } from "./math/log";
import { Overlay } from "./overlay";

type PlayBeat = Beat<PlayParams, PlayModel>;
type Caption = PlayBeat["caption"];

/** The picture goes to a shot. The film has the soft start and the soft end. */
const go = (duration: number, shot: string, caption: Caption): PlayBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): PlayBeat => ({ duration, caption });

const costs = "The page says: a shirt costs 60.";
const writes = "Ada writes 80. The log says it.";
const early = "Ada's 80 goes to the disk early.";
const stops = "But Ada gives up. 60 comes back.";
const ben = "Then Ben writes 70 and is done.";
const left = "The power fails. This is left.";
const must = "Ben is done. The page must say 70.";

const short = "A short way: repeat Ben's change.";
const ask = "Then take back Ada's. What is left?";
const reply = ({ guess, results }: PlayModel): string => {
  const lost = "Ben's 70 is lost.";
  if (guess === null) {
    return `${results.short}! ${lost}`;
  }
  return guess === results.short
    ? `Yes, ${guess}. ${lost}`
    : `Not ${guess}, but ${results.short}. ${lost}`;
};
const takes = "Ada's change goes back.";
const older = "Ada's 60 is older than Ben's 70.";

const all = "Now repeat all, in the old order.";
const comes = "Ada's 80 comes, and it goes away.";
const last = "Ben's 70 comes after it, and stays.";
const ended = "Both have ended, so 70 stays.";
const place = "Ada's step back stays at its place.";
const name = "This is called repeating history.";

const cem = "Cem writes 90, and then 50.";
const open = "The power fails. Cem is not done.";
const again = "Repeat all, up to the last line.";
const fifty = "It says 50, as at the crash.";
const back = "Then only Cem's changes go back.";
const newest = "The newest first: 90, then 70.";

const line = "Each step back writes a line, too.";
const fails = "What if the power fails right now?";
const same = "The same rule again: repeat all.";
const goes = "Then take back Cem's changes.";
const seventy = "70 again. The rule stays the same.";

const explore = ({ moved, results }: PlayModel): string => {
  if (!moved) {
    return "Now move the crash.";
  }
  return results.short === results.all
    ? `Here, both ways give ${results.all}.`
    : `The short way gives ${results.short}, not ${results.all}.`;
};

/**
 * Two ways to repair a page after a crash. The short way repeats only the changes that count, and
 * then it takes back the others. It destroys a change that counts, because a step back is right
 * only at its place in the order. The other way repeats all lines.
 */
export const scene = defineScene<PlayParams, PlayModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    answer: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which price is left?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS.map(String),
      },
    },
    crash: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: OF_PEOPLE } },
    price: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 90 } },
  },
  steps: [
    {
      id: "people",
      title: "Two people, one price",
      controls: [],
      beats: [
        rest(3, costs),
        go(1.4, "ada writes", writes),
        rest(1.4, writes),
        go(1, "early", early),
        rest(2.4, early),
        go(2, "ada gives up", stops),
        rest(2, stops),
        go(2, "ben", ben),
        rest(2.2, ben),
        go(0.6, "crash", left),
        rest(1.6, left),
        go(0.4, "must", must),
        rest(2.6, must),
      ],
    },
    {
      id: "short",
      title: "A short way",
      controls: ["answer"],
      beats: [
        { ...go(0.6, "short", short), controls: [] },
        { ...go(2.6, "ben first", short), controls: [] },
        { ...rest(1.2, short), controls: [] },
        { ...go(0.4, "ask", ask), controls: [] },
        { ...rest(12, ask), ask: "answer" },
        go(2.4, "ada back", takes),
        go(0.5, "lost", reply),
        rest(2.6, reply),
        go(0.5, "older", older),
        rest(3, older),
      ],
    },
    {
      id: "all",
      title: "Repeat all",
      controls: [],
      beats: [
        go(1, "aside", all),
        go(0.5, "all comes", all),
        rest(1.6, all),
        go(2.2, "ada again", comes),
        rest(0.8, comes),
        go(1.2, "ben again", last),
        rest(1.4, last),
        go(0.5, "right", ended),
        rest(3.2, ended),
        go(0.5, "place", place),
        rest(3, place),
        go(0.5, "name", name),
        rest(3.4, name),
      ],
    },
    {
      id: "open",
      title: "One person is still open",
      controls: [],
      beats: [
        go(0.5, "away", cem),
        go(0.5, "memory again", cem),
        go(2, "cem", cem),
        rest(1.6, cem),
        go(0.6, "second crash", open),
        rest(2.4, open),
        go(0.5, "all again", again),
        go(3.4, "all down", again),
        rest(2.2, fifty),
        go(1.6, "cem back", back),
        rest(1.2, back),
        go(0.5, "seventy", newest),
        rest(3, newest),
      ],
    },
    {
      id: "twice",
      title: "The power fails again",
      controls: [],
      beats: [
        go(0.4, "once more", line),
        go(0.5, "one step", line),
        go(1.2, "its line", line),
        rest(2.4, line),
        go(0.6, "third crash", fails),
        rest(1.6, fails),
        go(0.4, "the same", same),
        go(3.4, "down again", same),
        rest(0.4, same),
        go(2, "back again", goes),
        rest(1.4, goes),
        go(0.5, "seventy again", seventy),
        rest(3, seventy),
      ],
    },
    {
      id: "try",
      title: "Move the crash",
      controls: ["crash", "price"],
      beats: [
        { ...go(0.5, "leaves", explore), controls: [] },
        { ...go(0.5, "own", explore), controls: [] },
        rest(5.4, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
