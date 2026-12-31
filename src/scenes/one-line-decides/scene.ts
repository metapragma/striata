import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { hasMoved, model, type OneLineModel, type OneLineParams } from "./math";
import { DISK_NAMES, PLACE_NAMES } from "./math/draw";
import { film } from "./math/film";
import { NEVER, NEW, OLD } from "./math/story";
import { Overlay } from "./overlay";

type LineBeat = Beat<OneLineParams, OneLineModel>;
type Caption = LineBeat["caption"];

/** The picture goes to a shot. The film has the soft start and the soft end. */
const go = (duration: number, shot: string, caption: Caption): LineBeat => ({
  duration,
  to: { shot: film.numberOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): LineBeat => ({ duration, caption });
const quiet = (beats: readonly LineBeat[]): LineBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const costs = ({ old }: OneLineModel): string => `The shirt costs ${old} on two pages.`;
const wants = ({ now }: OneLineModel): string => `Ada wants both to say ${now}.`;
const notes = "First, the log gets a line for each.";
const done = "Then a line says: Ada is done.";
const anyTime = "The pages go down at any time.";

const left = "The power fails. This is left.";
const other = "Another crash can leave this disk.";
const whichDisk = ({ now }: OneLineModel): string => `Which disk ends with ${now} and ${now}?`;
const thisDisk = ({ foundDisk }: OneLineModel): string =>
  foundDisk ? "Right: the last line is there." : "This one: the last line is there.";
const picked = (seen: OneLineModel): string => {
  switch (seen.disk) {
    case 1:
      return "There, the last line is missing.";
    case 3:
      return "Not both: one has no last line.";
    default:
      return thisDisk(seen);
  }
};
const counts = "So the repair writes all new prices.";
const missing = "Here it is missing. All goes back.";
const decides = "The line decides, not the pages.";

const places = "Now try every place for a crash.";
const rows = "Each row is one crash.";
const after = "After the last line, both count.";
const before = "Before it, nothing counts.";
const earlier = "Earlier, it is the same.";
const edge = "The result changes at the last line.";
const half = "Half a line does not count.";
const whole = "A whole line counts again.";
const early = "Now a page goes down early.";
const stays = "The result does not move.";

const hundred = ({ many }: OneLineModel): string => `The same, with ${many} changes.`;
const own = "Each page goes at its own time.";
const once = "But the result changes only once.";

const tooEarly = "What if this line goes too early?";
const whichPlace = ({ mixed }: OneLineModel): string =>
  `Which crash ends with ${mixed.shop} and ${mixed.web}?`;
const thisPlace = ({ foundPlace }: OneLineModel): string =>
  foundPlace ? "Right: one new price, one old." : "This one: one new price, one old.";
const pickedPlace = (seen: OneLineModel): string =>
  seen.foundPlace || seen.place === 0
    ? thisPlace(seen)
    : `There, it gives ${seen.chosen.shop} and ${seen.chosen.web}.`;
const why = "Ada is done, but a line is missing.";
const rule = "So all other lines must go first.";
const name = "This last line is the commit.";

const explore = (seen: OneLineModel): string => {
  if (seen.pressed.early) {
    return `Too early: this gives ${seen.mixed.shop} and ${seen.mixed.web}.`;
  }
  return hasMoved(seen) ? "The page moved. The result stays." : "Try to change the result.";
};

/**
 * One line of the log decides about a whole transaction. The table has a row for
 * each place where a crash can come. A page can go down at any row after its line,
 * and the person can move it. The result changes in one row: at the last line.
 */
export const scene = defineScene<OneLineParams, OneLineModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    disk: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: `Which disk gives ${NEW} and ${NEW} after the repair?`,
        min: 1,
        max: 3,
        options: [...DISK_NAMES, "Both"],
      },
    },
    place: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: `Which crash gives ${NEW} and ${OLD} after the repair?`,
        min: 1,
        max: PLACE_NAMES.length,
        options: PLACE_NAMES,
      },
    },
    shop: { initial: NEVER, snap: true, control: { kind: "direct", min: 1, max: NEVER } },
    web: { initial: NEVER, snap: true, control: { kind: "direct", min: 2, max: NEVER } },
    early: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
  },
  steps: [
    {
      id: "log",
      title: "Two changes, three lines",
      controls: [],
      beats: [
        rest(2.8, costs),
        rest(2.2, wants),
        go(1, "shop line", notes),
        go(1, "web line", notes),
        rest(0.8, notes),
        go(1, "last line", done),
        rest(1.4, done),
        go(0.6, "any time", anyTime),
        rest(2.6, anyTime),
      ],
    },
    {
      id: "disks",
      title: "Two disks",
      controls: ["disk"],
      beats: [
        ...quiet([
          go(0.4, "power", left),
          go(0.7, "left", left),
          rest(1, left),
          go(1, "aside", left),
          go(0.7, "other disk", other),
          rest(1.8, other),
          go(0.4, "which disk", whichDisk),
        ]),
        { ...rest(12, whichDisk), ask: "disk" as const },
        go(0.5, "your disk", picked),
        rest(1.7, picked),
        go(0.5, "this disk", thisDisk),
        rest(1.6, thisDisk),
        ...quiet([
          go(1.2, "all counts", counts),
          rest(1.6, counts),
          go(1.2, "all back", missing),
          rest(1.8, missing),
          go(0.5, "decides", decides),
          rest(2.2, decides),
        ]),
      ],
    },
    {
      id: "places",
      title: "Every crash place",
      controls: [],
      beats: [
        go(1.8, "table", places),
        rest(0.4, places),
        go(0.8, "rows", rows),
        rest(2.2, rows),
        go(0.8, "after", after),
        rest(1.8, after),
        go(0.8, "before", before),
        rest(1.4, before),
        go(0.7, "earlier", earlier),
        rest(0.5, earlier),
        go(0.7, "earliest", earlier),
        rest(0.6, earlier),
        go(0.8, "edge", edge),
        rest(1.8, edge),
        go(0.9, "half", half),
        rest(2.2, half),
        go(0.7, "whole", whole),
        rest(1.3, whole),
        go(1.4, "shop early", early),
        rest(1.2, early),
        go(1.2, "web early", stays),
        rest(1.4, stays),
      ],
    },
    {
      id: "hundred",
      title: "A hundred changes",
      controls: [],
      beats: [
        go(1, "hundred", hundred),
        rest(1, hundred),
        go(2.4, "spread", own),
        rest(1.2, own),
        rest(2.4, once),
      ],
    },
    {
      id: "early",
      title: "The last line too early",
      controls: ["place"],
      beats: [
        ...quiet([
          go(0.7, "back", tooEarly),
          go(1.4, "too early", tooEarly),
          rest(0.5, tooEarly),
          go(0.4, "which place", whichPlace),
        ]),
        { ...rest(12, whichPlace), ask: "place" as const },
        go(0.6, "your place", pickedPlace),
        rest(1.6, pickedPlace),
        go(0.6, "half place", thisPlace),
        rest(1.6, thisPlace),
        ...quiet([
          go(0.6, "missing", why),
          rest(2, why),
          go(0.6, "line comes", rule),
          go(1.4, "at the end", rule),
          rest(0.8, rule),
          go(0.5, "name", name),
          rest(2.8, name),
        ]),
      ],
    },
    {
      id: "try",
      title: "Move the pages, and the last line",
      controls: ["shop", "web", "early"],
      beats: [...quiet([go(0.25, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
